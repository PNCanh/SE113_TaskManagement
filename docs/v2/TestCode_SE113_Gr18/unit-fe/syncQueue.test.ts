// F31: fe/src/shared/sync/syncQueue.ts – createSyncQueue({send, debounceMs, maxRetries})
// F32: fe/src/shared/sync/syncQueue.ts – isTransientError(error)
// F33: fe/src/modules/tasks/taskStatusSync.ts – withPendingStatus(tasks, pending)
// Đồng hồ giả lập (vi fake timers) để điều khiển debounce 800 ms và backoff 1s/2s/4s.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ApiError } from '@fe/shared/api/client';
import { createSyncQueue, isTransientError, type SyncEvent, type SyncItem } from '@fe/shared/sync/syncQueue';
import { withPendingStatus } from '@fe/modules/tasks/taskStatusSync';
import type { TaskStatus } from '@fe/modules/projects/projects';

function deferred() {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function setup(send: (key: string, value: string) => Promise<unknown>, options: { maxRetries?: number } = {}) {
  const sendMock = vi.fn(send);
  const queue = createSyncQueue<string>({ send: sendMock, debounceMs: 800, ...options });
  const events: SyncEvent<string>[] = [];
  queue.onEvent(event => events.push(event));
  return { queue, send: sendMock, events };
}

describe('F31 – createSyncQueue({send, debounceMs, maxRetries})', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test('F31-UTCID01 | N | set("t1","done") rồi chờ 800 ms | gửi 1 request với "done"', async () => {
    const { queue, send } = setup(async () => undefined);
    queue.set('t1', 'done', 'todo');
    await vi.advanceTimersByTimeAsync(799);
    expect(send).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith('t1', 'done');
  });

  test('F31-UTCID02 | N | đổi A → B → C trong thời gian debounce | chỉ gửi C (gộp thay đổi)', async () => {
    const { queue, send } = setup(async () => undefined);
    queue.set('t1', 'B', 'A');
    await vi.advanceTimersByTimeAsync(300);
    queue.set('t1', 'C', 'A');
    await vi.advanceTimersByTimeAsync(800);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith('t1', 'C');
  });

  test('F31-UTCID03 | B | set giá trị bằng giá trị server (base) | không gửi, snapshot rỗng', async () => {
    const { queue, send } = setup(async () => undefined);
    queue.set('t1', 'todo', 'todo');
    await vi.advanceTimersByTimeAsync(2000);
    expect(send).not.toHaveBeenCalled();
    expect(queue.getSnapshot().size).toBe(0);
  });

  test('F31-UTCID04 | N | đổi A → B rồi về A trước khi gửi | không gửi request nào', async () => {
    const { queue, send } = setup(async () => undefined);
    queue.set('t1', 'B', 'A');
    queue.set('t1', 'A', 'A');
    await vi.advanceTimersByTimeAsync(2000);
    expect(send).not.toHaveBeenCalled();
    expect(queue.getSnapshot().size).toBe(0);
  });

  test('F31-UTCID05 | N | server lưu thành công | phát "confirmed" rồi "idle", snapshot rỗng', async () => {
    const { queue, events } = setup(async () => undefined);
    queue.set('t1', 'done', 'todo');
    expect(queue.getSnapshot().get('t1')).toMatchObject({ value: 'done', phase: 'pending' });
    await vi.advanceTimersByTimeAsync(800);
    expect(events).toEqual([{ type: 'confirmed', key: 't1', value: 'done' }, { type: 'idle' }]);
    expect(queue.getSnapshot().size).toBe(0);
  });

  test('F31-UTCID06 | A | server trả 403 (lỗi nghiệp vụ) | phát "rejected" với restored = base, không thử lại', async () => {
    const { queue, send, events } = setup(async () => {
      throw new ApiError(403, 'Bạn chỉ có quyền xem trong dự án này.', 'FORBIDDEN');
    });
    queue.set('t1', 'done', 'todo');
    await vi.advanceTimersByTimeAsync(800);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(send).toHaveBeenCalledTimes(1);
    expect(events[0]).toMatchObject({ type: 'rejected', key: 't1', value: 'done', restored: 'todo' });
    expect(queue.getSnapshot().size).toBe(0);
  });

  test('F31-UTCID07 | A | mất mạng (ApiError status 0) liên tục | thử lại 3 lần (1s, 2s, 4s) rồi phase "failed"', async () => {
    const { queue, send } = setup(async () => {
      throw new ApiError(0, 'Không kết nối được máy chủ', 'NETWORK_ERROR');
    });
    queue.set('t1', 'done', 'todo');
    await vi.advanceTimersByTimeAsync(800);
    expect(send).toHaveBeenCalledTimes(1);
    expect(queue.getSnapshot().get('t1')?.phase).toBe('retrying');
    await vi.advanceTimersByTimeAsync(999);
    expect(send).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1); // +1s
    expect(send).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(2000); // +2s
    expect(send).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(4000); // +4s
    expect(send).toHaveBeenCalledTimes(4);
    const item = queue.getSnapshot().get('t1') as SyncItem<string>;
    expect(item.phase).toBe('failed');
    expect(item.value).toBe('done');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(send).toHaveBeenCalledTimes(4);
  });

  test('F31-UTCID08 | N | mục "failed" rồi gọi retry(), server trả OK | phát "confirmed", snapshot rỗng', async () => {
    let online = false;
    const { queue, send, events } = setup(
      async () => {
        if (!online) throw new ApiError(0, 'offline', 'NETWORK_ERROR');
      },
      { maxRetries: 0 },
    );
    queue.set('t1', 'done', 'todo');
    await vi.advanceTimersByTimeAsync(800);
    expect(queue.getSnapshot().get('t1')?.phase).toBe('failed');
    online = true;
    queue.retry();
    await vi.advanceTimersByTimeAsync(0);
    expect(send).toHaveBeenCalledTimes(2);
    expect(events).toContainEqual({ type: 'confirmed', key: 't1', value: 'done' });
    expect(queue.getSnapshot().size).toBe(0);
  });

  test('F31-UTCID09 | N | mục "failed" rồi gọi discard() | phát "rejected" (restored = base), xóa khỏi hàng đợi', async () => {
    const { queue, events } = setup(
      async () => {
        throw new ApiError(503, 'Service Unavailable');
      },
      { maxRetries: 0 },
    );
    queue.set('t1', 'done', 'todo');
    await vi.advanceTimersByTimeAsync(800);
    expect(queue.getSnapshot().get('t1')?.phase).toBe('failed');
    queue.discard();
    expect(events.find(event => event.type === 'rejected')).toMatchObject({ type: 'rejected', key: 't1', value: 'done', restored: 'todo' });
    expect(queue.getSnapshot().size).toBe(0);
  });

  test('F31-UTCID10 | N | đổi tiếp khi request đang chạy | sau khi request 1 xong gửi ngay giá trị mới nhất', async () => {
    const first = deferred();
    const { queue, send } = setup(async (_key, value) => {
      if (value === 'B') return first.promise;
      return undefined;
    });
    queue.set('t1', 'B', 'A');
    await vi.advanceTimersByTimeAsync(800);
    expect(send).toHaveBeenCalledTimes(1);
    queue.set('t1', 'C', 'A'); // đang gửi B
    await vi.advanceTimersByTimeAsync(800);
    expect(send).toHaveBeenCalledTimes(1); // không gửi chồng khi B chưa xong
    first.resolve();
    await vi.advanceTimersByTimeAsync(0);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls.map(call => call[1])).toEqual(['B', 'C']);
  });

  test('F31-UTCID11 | N | flushAll() khi đang chờ debounce | gửi ngay, không đợi 800 ms', async () => {
    const { queue, send } = setup(async () => undefined);
    queue.set('t1', 'done', 'todo');
    queue.flushAll();
    await vi.advanceTimersByTimeAsync(0);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith('t1', 'done');
  });

  test('F31-UTCID12 | B | maxRetries = 0, lỗi 500 | chuyển "failed" ngay sau lần gửi đầu', async () => {
    const { queue, send } = setup(
      async () => {
        throw new ApiError(500, 'Lỗi máy chủ.');
      },
      { maxRetries: 0 },
    );
    queue.set('t1', 'done', 'todo');
    await vi.advanceTimersByTimeAsync(800);
    expect(send).toHaveBeenCalledTimes(1);
    expect(queue.getSnapshot().get('t1')?.phase).toBe('failed');
  });

  test('F31-UTCID13 | N | 2 khóa khác nhau t1, t2 | gửi độc lập cho từng khóa', async () => {
    const { queue, send } = setup(async () => undefined);
    queue.set('t1', 'done', 'todo');
    queue.set('t2', 'blocked', 'todo');
    await vi.advanceTimersByTimeAsync(800);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send).toHaveBeenCalledWith('t1', 'done');
    expect(send).toHaveBeenCalledWith('t2', 'blocked');
  });
});

describe('F32 – isTransientError(error)', () => {
  test.each([
    ['F32-UTCID01 | N | ApiError status 0 (mất mạng) | true', 0, true],
    ['F32-UTCID02 | N | ApiError 408 | true', 408, true],
    ['F32-UTCID03 | N | ApiError 429 | true', 429, true],
    ['F32-UTCID04 | B | ApiError 500 | true', 500, true],
    ['F32-UTCID05 | B | ApiError 499 | false', 499, false],
    ['F32-UTCID06 | N | ApiError 400 | false', 400, false],
    ['F32-UTCID07 | N | ApiError 403 | false', 403, false],
    ['F32-UTCID08 | N | ApiError 404 | false', 404, false],
  ])('%s', (_title, status, expected) => {
    expect(isTransientError(new ApiError(status, 'x'))).toBe(expected);
  });
  test('F32-UTCID09 | A | TypeError (không phải ApiError) | true', () => {
    expect(isTransientError(new TypeError('Failed to fetch'))).toBe(true);
  });
});

describe('F33 – withPendingStatus(tasks, pending)', () => {
  type Row = { id: string; status: TaskStatus; title: string };
  const tasks: Row[] = [
    { id: 't1', status: 'Cần làm', title: 'A' },
    { id: 't2', status: 'Đang làm', title: 'B' },
  ];
  const pending = (entries: [string, TaskStatus][]) =>
    new Map(entries.map(([key, value]) => [key, { value, phase: 'pending' as const }]));

  test('F33-UTCID01 | N | snapshot rỗng | trả lại đúng mảng ban đầu (cùng tham chiếu)', () => {
    expect(withPendingStatus(tasks, new Map())).toBe(tasks);
  });
  test('F33-UTCID02 | N | t1 đang chờ "Hoàn thành" | t1.status = "Hoàn thành", t2 giữ nguyên', () => {
    const result = withPendingStatus(tasks, pending([['t1', 'Hoàn thành']]));
    expect(result[0]).toEqual({ id: 't1', status: 'Hoàn thành', title: 'A' });
    expect(result[1]).toBe(tasks[1]);
    expect(tasks[0].status).toBe('Cần làm'); // không sửa dữ liệu gốc
  });
  test('F33-UTCID03 | B | giá trị chờ trùng trạng thái hiện tại | giữ nguyên object', () => {
    const result = withPendingStatus(tasks, pending([['t2', 'Đang làm']]));
    expect(result[1]).toBe(tasks[1]);
  });
  test('F33-UTCID04 | A | khóa chờ không có trong danh sách | danh sách không đổi', () => {
    const result = withPendingStatus(tasks, pending([['t9', 'Bị chặn']]));
    expect(result).toEqual(tasks);
    result.forEach((task, index) => expect(task).toBe(tasks[index]));
  });
});
