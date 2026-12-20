// F34: fe/src/shared/api/client.ts – requestRaw(path, options)          (fetch giả lập bằng vi.fn)
// F35: fe/src/shared/auth/session.ts – storeSession / getSession / clearSession / updateSessionUser
// Mỗi test nạp lại module (vi.resetModules) để trạng thái phiên trong RAM không lẫn giữa các test.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Session, SessionUser } from '@fe/shared/auth/session';

const KEY = 'taskflow.session';

const user: SessionUser = {
  id: 'u1',
  email: 'member@mail.test',
  fullName: 'Thành viên',
  avatarUrl: null,
  role: 'User',
  roleCode: 'user',
  status: 'Hoạt động',
  statusCode: 'active',
  authProvider: 'email',
  notifyInApp: true,
  notifyEmail: false,
};

const nowSec = () => Math.floor(Date.now() / 1000);
const makeSession = (overrides: Partial<Session> = {}): Session => ({
  accessToken: 'old-token',
  refreshToken: 'refresh-1',
  expiresAt: nowSec() + 3600,
  user,
  ...overrides,
});

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

async function loadModules() {
  vi.resetModules();
  const session = await import('@fe/shared/auth/session');
  const client = await import('@fe/shared/api/client');
  return { ...session, ...client };
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('F34 – requestRaw(path, options)', () => {
  function mockFetch(...responses: Array<Response | Error | ((url: string, init: RequestInit) => Response)>) {
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      const next = responses.length > 1 ? responses.shift()! : responses[0];
      if (next instanceof Error) throw next;
      return typeof next === 'function' ? next(url, init) : next;
    });
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }
  const headerOf = (init: RequestInit | undefined, name: string) => (init?.headers as Record<string, string> | undefined)?.[name];

  test('F34-UTCID01 | N | có phiên, gọi GET /api/me | gửi header "Authorization: Bearer old-token", trả JSON', async () => {
    const m = await loadModules();
    m.setSession(makeSession(), true);
    const fetchMock = mockFetch(json(200, { data: { id: 'u1' } }));
    const result = await m.requestRaw('/api/me');
    expect(result).toEqual({ data: { id: 'u1' } });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${m.API_URL}/api/me`);
    expect(headerOf(init, 'Authorization')).toBe('Bearer old-token');
  });

  test('F34-UTCID02 | N | options.auth = false | không gửi header Authorization', async () => {
    const m = await loadModules();
    m.setSession(makeSession(), true);
    const fetchMock = mockFetch(json(200, { data: {} }));
    await m.requestRaw('/api/auth/login', { method: 'POST', body: { email: 'a@b.c' }, auth: false });
    expect(headerOf(fetchMock.mock.calls[0][1], 'Authorization')).toBeUndefined();
  });

  test('F34-UTCID03 | A | fetch lỗi mạng (backend tắt) | ApiError status 0, code NETWORK_ERROR', async () => {
    const m = await loadModules();
    mockFetch(new TypeError('Failed to fetch'));
    const error = await m.requestRaw('/api/me').catch(err => err);
    expect(error).toBeInstanceOf(m.ApiError);
    expect(error.status).toBe(0);
    expect(error.code).toBe('NETWORK_ERROR');
  });

  test('F34-UTCID04 | N | server trả 204 No Content | trả undefined', async () => {
    const m = await loadModules();
    m.setSession(makeSession(), true);
    mockFetch(new Response(null, { status: 204 }));
    await expect(m.requestRaw('/api/tasks/x', { method: 'DELETE' })).resolves.toBeUndefined();
  });

  test('F34-UTCID05 | A | 401 rồi refresh thành công | gọi /api/auth/refresh, gửi lại request với token mới', async () => {
    const m = await loadModules();
    m.setSession(makeSession(), true);
    const fetchMock = mockFetch((url, init) => {
      if (url.endsWith('/api/auth/refresh')) {
        return json(200, { data: { user, session: { accessToken: 'new-token', refreshToken: 'refresh-2', expiresAt: nowSec() + 3600 } } });
      }
      return headerOf(init, 'Authorization') === 'Bearer new-token' ? json(200, { data: { ok: true } }) : json(401, { error: { code: 'UNAUTHORIZED', message: 'Hết hạn' } });
    });
    const result = await m.requestRaw('/api/me');
    expect(result).toEqual({ data: { ok: true } });
    const urls = fetchMock.mock.calls.map(call => call[0]);
    expect(urls).toEqual([`${m.API_URL}/api/me`, `${m.API_URL}/api/auth/refresh`, `${m.API_URL}/api/me`]);
    expect(JSON.parse(String(fetchMock.mock.calls[1][1].body))).toEqual({ refreshToken: 'refresh-1' });
    expect(m.getSession()?.accessToken).toBe('new-token');
  });

  test('F34-UTCID06 | A | 401 và refresh thất bại | xóa phiên, ném ApiError 401', async () => {
    const m = await loadModules();
    m.setSession(makeSession(), true);
    mockFetch(url => (url.endsWith('/api/auth/refresh') ? json(401, { error: { code: 'UNAUTHORIZED', message: 'Refresh hỏng' } }) : json(401, { error: { code: 'UNAUTHORIZED', message: 'Hết hạn' } })));
    const error = await m.requestRaw('/api/me').catch(err => err);
    expect(error).toBeInstanceOf(m.ApiError);
    expect(error.status).toBe(401);
    expect(m.getSession()).toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  test('F34-UTCID07 | A | 403 ACCOUNT_BANNED | xóa phiên, ném ApiError 403 code ACCOUNT_BANNED', async () => {
    const m = await loadModules();
    m.setSession(makeSession(), true);
    mockFetch(json(403, { error: { code: 'ACCOUNT_BANNED', message: 'Tài khoản đã bị khóa.' } }));
    const error = await m.requestRaw('/api/me').catch(err => err);
    expect(error.status).toBe(403);
    expect(error.code).toBe('ACCOUNT_BANNED');
    expect(m.getSession()).toBeNull();
  });

  test('F34-UTCID08 | A | 400 kèm thông báo lỗi | ApiError mang message + code từ server, giữ phiên', async () => {
    const m = await loadModules();
    m.setSession(makeSession(), true);
    mockFetch(json(400, { error: { code: 'BAD_REQUEST', message: 'Trường "title" là bắt buộc.' } }));
    const error = await m.requestRaw('/api/projects', { method: 'POST', body: {} }).catch(err => err);
    expect(error.status).toBe(400);
    expect(error.code).toBe('BAD_REQUEST');
    expect(error.message).toBe('Trường "title" là bắt buộc.');
    expect(m.getSession()?.accessToken).toBe('old-token');
  });

  test('F34-UTCID09 | B | access token còn < 30 giây | refresh trước rồi mới gọi API', async () => {
    const m = await loadModules();
    m.setSession(makeSession({ expiresAt: nowSec() + 20 }), true);
    const fetchMock = mockFetch(url =>
      url.endsWith('/api/auth/refresh')
        ? json(200, { data: { user, session: { accessToken: 'new-token', refreshToken: 'refresh-2', expiresAt: nowSec() + 3600 } } })
        : json(200, { data: { ok: true } }),
    );
    await m.requestRaw('/api/me');
    expect(fetchMock.mock.calls.map(call => call[0])).toEqual([`${m.API_URL}/api/auth/refresh`, `${m.API_URL}/api/me`]);
    expect(headerOf(fetchMock.mock.calls[1][1], 'Authorization')).toBe('Bearer new-token');
  });

  test('F34-UTCID10 | N | query có undefined / null / "" | bỏ các tham số rỗng khỏi URL', async () => {
    const m = await loadModules();
    const fetchMock = mockFetch(json(200, { data: [] }));
    await m.requestRaw('/api/tasks', { query: { status: 'todo', priority: undefined, assigneeId: null, q: '', page: 2 } });
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect([...url.searchParams.keys()].sort()).toEqual(['page', 'status']);
    expect(url.searchParams.get('status')).toBe('todo');
    expect(url.searchParams.get('page')).toBe('2');
  });

  test('F34-UTCID11 | A | 502 với body không phải JSON | ApiError message "Lỗi 502"', async () => {
    const m = await loadModules();
    mockFetch(new Response('<html>Bad Gateway</html>', { status: 502, headers: { 'Content-Type': 'text/html' } }));
    const error = await m.requestRaw('/api/me').catch(err => err);
    expect(error).toBeInstanceOf(m.ApiError);
    expect(error.status).toBe(502);
    expect(error.message).toBe('Lỗi 502');
  });
});

describe('F35 – storeSession / getSession / clearSession / updateSessionUser', () => {
  const payload = () => ({ user, session: { accessToken: 'tok', refreshToken: 'ref', expiresAt: nowSec() + 3600 } });

  test('F35-UTCID01 | N | setSession(s, remember = true) | lưu vào localStorage, không có trong sessionStorage', async () => {
    const m = await loadModules();
    m.storeSession(payload(), true);
    expect(JSON.parse(localStorage.getItem(KEY)!).accessToken).toBe('tok');
    expect(sessionStorage.getItem(KEY)).toBeNull();
    expect(m.getSession()?.user.email).toBe(user.email);
  });

  test('F35-UTCID02 | N | setSession(s, remember = false) | lưu vào sessionStorage', async () => {
    const m = await loadModules();
    m.storeSession(payload(), false);
    expect(JSON.parse(sessionStorage.getItem(KEY)!).accessToken).toBe('tok');
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  test('F35-UTCID03 | N | remember không truyền, phiên cũ ở localStorage | tiếp tục lưu ở localStorage', async () => {
    const m = await loadModules();
    m.setSession(makeSession(), true);
    m.setSession(makeSession({ accessToken: 'rotated' }));
    expect(JSON.parse(localStorage.getItem(KEY)!).accessToken).toBe('rotated');
    expect(sessionStorage.getItem(KEY)).toBeNull();
  });

  test('F35-UTCID04 | N | clearSession() | xóa cả 2 storage, getSession() = null', async () => {
    const m = await loadModules();
    m.setSession(makeSession(), true);
    sessionStorage.setItem(KEY, JSON.stringify(makeSession()));
    m.clearSession();
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(sessionStorage.getItem(KEY)).toBeNull();
    expect(m.getSession()).toBeNull();
  });

  test('F35-UTCID05 | A | updateSessionUser khi chưa đăng nhập | không tạo phiên', async () => {
    const m = await loadModules();
    m.updateSessionUser({ ...user, fullName: 'Tên mới' });
    expect(m.getSession()).toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(sessionStorage.getItem(KEY)).toBeNull();
  });

  test('F35-UTCID06 | A | localStorage chứa JSON hỏng khi mở app | xóa khóa hỏng, getSession() = null', async () => {
    localStorage.setItem(KEY, '{bad json');
    const m = await loadModules();
    expect(m.getSession()).toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  test('F35-UTCID07 | N | phiên lưu ở sessionStorage khi mở app | getSession() đọc được phiên', async () => {
    sessionStorage.setItem(KEY, JSON.stringify(makeSession({ accessToken: 'from-session-storage' })));
    const m = await loadModules();
    expect(m.getSession()?.accessToken).toBe('from-session-storage');
  });
});
