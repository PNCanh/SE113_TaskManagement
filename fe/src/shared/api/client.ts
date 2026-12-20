import { clearSession, getSession, setSession, type Session, type SessionTokens, type SessionUser } from '../auth/session';

// Bản build production mặc định gọi API cùng domain (FE + BE deploy chung một project Vercel).
// Dev mặc định gọi BE local. Đặt VITE_API_URL nếu BE nằm ở domain khác.
export const API_URL = ((import.meta.env.VITE_API_URL as string | undefined) ?? (import.meta.env.PROD ? '' : 'http://localhost:3000'))
  .trim()
  .replace(/\/$/, '');

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, message: string, code = 'ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  auth?: boolean;
}

export interface Paged<T> {
  data: T;
  meta: { page: number; pageSize: number; total: number; pageCount?: number; unreadCount?: number };
}

interface SessionPayload {
  user: SessionUser;
  session: SessionTokens | null;
}

let refreshing: Promise<boolean> | null = null;

/** Lưu session trả về từ BE (login, register, refresh, exchange). */
export function storeSession(payload: SessionPayload, remember?: boolean): Session | null {
  if (!payload.session) return null;
  const session: Session = { ...payload.session, user: payload.user };
  setSession(session, remember);
  return session;
}

async function refreshSession(): Promise<boolean> {
  const session = getSession();
  if (!session?.refreshToken) return false;
  refreshing ??= (async () => {
    try {
      const response = await fetch(`${API_URL}/api/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: session.refreshToken }),
      });
      if (!response.ok) return false;
      const json = await response.json();
      storeSession(json.data);
      return true;
    } catch {
      return false;
    } finally {
      setTimeout(() => { refreshing = null; }, 0);
    }
  })();
  return refreshing;
}

function buildUrl(path: string, query?: RequestOptions['query']) {
  const url = new URL(`${API_URL}${path}`, window.location.origin);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
  }
  return url.toString();
}

async function send(path: string, options: RequestOptions): Promise<Response> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  const session = getSession();
  if (options.auth !== false && session) headers.Authorization = `Bearer ${session.accessToken}`;
  try {
    return await fetch(buildUrl(path, options.query), {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(0, `Không kết nối được máy chủ (${API_URL || window.location.origin}). Backend đã chạy chưa?`, 'NETWORK_ERROR');
  }
}

/** Gọi API, trả về toàn bộ JSON ({ data, meta }). Tự refresh token khi hết hạn. */
export async function requestRaw<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const session = getSession();
  if (options.auth !== false && session && session.expiresAt * 1000 < Date.now() + 30_000) {
    await refreshSession();
  }

  let response = await send(path, options);
  if (response.status === 401 && options.auth !== false && getSession()) {
    if (await refreshSession()) response = await send(path, options);
    else clearSession();
  }
  if (response.status === 204) return undefined as T;

  const json = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && options.auth !== false) clearSession();
    if (response.status === 403 && ['ACCOUNT_BANNED', 'ACCOUNT_DELETED'].includes(json?.error?.code)) clearSession();
    throw new ApiError(response.status, json?.error?.message ?? `Lỗi ${response.status}`, json?.error?.code);
  }
  return json as T;
}

/** Gọi API và chỉ lấy `data`. */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const json = await requestRaw<{ data: T }>(path, options);
  return json?.data as T;
}

export const errorMessage = (error: unknown) => (error instanceof Error ? error.message : 'Đã có lỗi xảy ra.');
