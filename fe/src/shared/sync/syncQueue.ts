import { useEffect, useRef, useSyncExternalStore } from 'react';
import { ApiError, errorMessage } from '../api/client';

/**
 * Hàng đợi đồng bộ "lạc quan" theo khóa (vd. id công việc).
 *
 * - UI cập nhật ngay: giá trị mong muốn nằm trong snapshot, màn hình phủ nó lên dữ liệu server.
 * - Gộp thay đổi (coalescing): mỗi khóa chỉ giữ giá trị MỚI NHẤT; sau `debounceMs` mới gửi.
 *   Kéo A → B → A trước khi gửi ⇒ không gửi request nào. Kéo A → B → C ⇒ chỉ gửi C.
 * - Tuần tự theo khóa: mỗi khóa tối đa 1 request đang chạy ⇒ không có chuyện request cũ
 *   về sau ghi đè request mới. Nếu người dùng đổi tiếp khi đang gửi, giá trị mới được gửi ngay sau đó.
 * - Không mất thay đổi: lỗi tạm thời (mất mạng, 5xx, 429) tự thử lại với backoff; hết lượt thì giữ
 *   nguyên trên UI ở trạng thái "failed" để thử lại (tự động khi có mạng trở lại).
 *   Lỗi nghiệp vụ (403, 404, 422...) thì hoàn tác về giá trị server đã xác nhận.
 * - Store sống ở cấp module nên chuyển màn hình không làm mất thay đổi đang chờ.
 */

export type SyncPhase = 'pending' | 'saving' | 'retrying' | 'failed';

export interface SyncItem<V> {
  /** Giá trị người dùng mong muốn (hiển thị trên UI). */
  value: V;
  phase: SyncPhase;
  error?: string;
}

export type SyncSnapshot<V> = ReadonlyMap<string, SyncItem<V>>;

export type SyncEvent<V> =
  /** Server đã lưu `value` cho `key`: hãy vá dữ liệu gốc để tránh card nhảy về chỗ cũ. */
  | { type: 'confirmed'; key: string; value: V }
  /** Server từ chối: UI đã hoàn tác về `restored`. */
  | { type: 'rejected'; key: string; value: V; restored: V; error: unknown }
  /** Hàng đợi vừa trống sau khi có gửi request: thời điểm tốt để tải lại dữ liệu 1 lần. */
  | { type: 'idle' };

interface SyncQueueOptions<V> {
  send: (key: string, value: V) => Promise<unknown>;
  /** Thời gian chờ gộp thay đổi trước khi gửi. */
  debounceMs?: number;
  /** Số lần tự thử lại khi gặp lỗi tạm thời. */
  maxRetries?: number;
  equals?: (a: V, b: V) => boolean;
}

interface Entry<V> {
  /** Giá trị server đã xác nhận gần nhất. */
  base: V;
  desired: V;
  inFlight: boolean;
  timer?: ReturnType<typeof setTimeout>;
  attempt: number;
  phase: SyncPhase;
  error?: unknown;
}

export interface SyncQueue<V> {
  /** Ghi nhận thay đổi. `base` = giá trị server hiện biết (chỉ dùng khi khóa chưa có trong hàng đợi). */
  set: (key: string, value: V, base: V) => void;
  /** Thử lại các mục lỗi (hoặc 1 khóa). */
  retry: (key?: string) => void;
  /** Bỏ các thay đổi lỗi chưa lưu được (hoặc 1 khóa), hoàn tác về giá trị server. */
  discard: (key?: string) => void;
  /** Gửi ngay mọi thay đổi đang chờ debounce. */
  flushAll: () => void;
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => SyncSnapshot<V>;
  onEvent: (listener: (event: SyncEvent<V>) => void) => () => void;
}

/** Lỗi có thể tự hết khi thử lại. */
export function isTransientError(error: unknown) {
  if (error instanceof ApiError) return error.status === 0 || error.status === 408 || error.status === 429 || error.status >= 500;
  return true;
}

const EMPTY = new Map<string, never>();

export function createSyncQueue<V>({ send, debounceMs = 800, maxRetries = 3, equals = Object.is }: SyncQueueOptions<V>): SyncQueue<V> {
  const entries = new Map<string, Entry<V>>();
  const listeners = new Set<() => void>();
  const eventListeners = new Set<(event: SyncEvent<V>) => void>();
  let snapshot: SyncSnapshot<V> = EMPTY;
  /** Đã gửi ít nhất 1 request kể từ lần trống gần nhất. */
  let sentSinceIdle = false;

  const commit = () => {
    snapshot = entries.size
      ? new Map([...entries].map(([key, entry]) => [key, {
        value: entry.desired,
        phase: entry.phase,
        error: entry.error === undefined ? undefined : errorMessage(entry.error),
      }]))
      : EMPTY;
    listeners.forEach(listener => listener());
  };

  const emit = (event: SyncEvent<V>) => eventListeners.forEach(listener => listener(event));

  const remove = (key: string) => {
    const entry = entries.get(key);
    if (entry) clearTimeout(entry.timer);
    entries.delete(key);
    if (!entries.size && sentSinceIdle) {
      sentSinceIdle = false;
      emit({ type: 'idle' });
    }
  };

  const schedule = (key: string, entry: Entry<V>, delay: number) => {
    clearTimeout(entry.timer);
    entry.timer = setTimeout(() => {
      entry.timer = undefined;
      void flush(key);
    }, delay);
  };

  async function flush(key: string) {
    const entry = entries.get(key);
    if (!entry || entry.inFlight) return; // đang gửi: xử lý tiếp khi request hiện tại xong
    clearTimeout(entry.timer);
    entry.timer = undefined;
    if (equals(entry.desired, entry.base)) {
      remove(key);
      commit();
      return;
    }

    const value = entry.desired;
    entry.inFlight = true;
    entry.phase = 'saving';
    sentSinceIdle = true;
    commit();

    try {
      await send(key, value);
      entry.inFlight = false;
      entry.base = value;
      entry.attempt = 0;
      entry.error = undefined;
      // Phát sự kiện TRƯỚC khi bỏ lớp phủ để dữ liệu gốc được vá trong cùng lượt render.
      emit({ type: 'confirmed', key, value });
      if (equals(entry.desired, entry.base)) remove(key);
      else {
        // Người dùng đã đổi tiếp trong lúc gửi → gửi giá trị mới nhất.
        entry.phase = 'pending';
        if (!entry.timer) schedule(key, entry, 0);
      }
    } catch (error) {
      entry.inFlight = false;
      if (!equals(entry.desired, value)) {
        // Giá trị gửi lỗi đã lỗi thời, gửi luôn giá trị mới nhất.
        entry.phase = 'pending';
        if (!entry.timer) schedule(key, entry, 0);
      } else if (isTransientError(error)) {
        entry.error = error;
        if (entry.attempt < maxRetries) {
          entry.attempt += 1;
          entry.phase = 'retrying';
          schedule(key, entry, 1000 * 2 ** (entry.attempt - 1)); // 1s, 2s, 4s
        } else {
          entry.phase = 'failed';
        }
      } else {
        emit({ type: 'rejected', key, value, restored: entry.base, error });
        remove(key);
      }
    }
    commit();
  }

  const queue: SyncQueue<V> = {
    set(key, value, base) {
      let entry = entries.get(key);
      if (!entry) {
        if (equals(value, base)) return;
        entry = { base, desired: value, inFlight: false, attempt: 0, phase: 'pending' };
        entries.set(key, entry);
      }
      entry.desired = value;
      entry.attempt = 0;
      entry.error = undefined;
      if (!entry.inFlight && equals(entry.desired, entry.base)) {
        // Đổi rồi đổi lại trước khi gửi: không cần request nào.
        remove(key);
      } else {
        if (!entry.inFlight) entry.phase = 'pending';
        schedule(key, entry, debounceMs);
      }
      commit();
    },
    retry(key) {
      for (const [entryKey, entry] of entries) {
        if ((key === undefined || key === entryKey) && entry.phase === 'failed' && !entry.inFlight) {
          entry.attempt = 0;
          entry.phase = 'pending';
          void flush(entryKey);
        }
      }
    },
    discard(key) {
      for (const [entryKey, entry] of [...entries]) {
        if ((key === undefined || key === entryKey) && entry.phase === 'failed' && !entry.inFlight) {
          emit({ type: 'rejected', key: entryKey, value: entry.desired, restored: entry.base, error: entry.error });
          remove(entryKey);
        }
      }
      commit();
    },
    flushAll() {
      for (const [key, entry] of entries) {
        if (entry.phase === 'pending' && !entry.inFlight) void flush(key);
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    getSnapshot: () => snapshot,
    onEvent(listener) {
      eventListeners.add(listener);
      return () => { eventListeners.delete(listener); };
    },
  };

  if (typeof window !== 'undefined') {
    // Có mạng trở lại → tự gửi lại các thay đổi lỗi.
    window.addEventListener('online', () => queue.retry());
    // Ẩn tab / sắp đóng tab → gửi ngay, không đợi debounce.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') queue.flushAll();
    });
    window.addEventListener('beforeunload', event => {
      if (!entries.size) return;
      queue.flushAll();
      event.preventDefault(); // cảnh báo: còn thay đổi chưa lưu
    });
  }

  return queue;
}

/** Đọc snapshot hàng đợi trong component. */
export function useSyncSnapshot<V>(queue: SyncQueue<V>) {
  return useSyncExternalStore(queue.subscribe, queue.getSnapshot);
}

/** Nghe sự kiện của hàng đợi; handler luôn là bản mới nhất (đọc được state hiện tại). */
export function useSyncEvents<V>(queue: SyncQueue<V>, handler: (event: SyncEvent<V>) => void) {
  const handlerRef = useRef(handler);
  useEffect(() => { handlerRef.current = handler; });
  useEffect(() => queue.onEvent(event => handlerRef.current(event)), [queue]);
}
