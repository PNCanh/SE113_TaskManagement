// Tiện ích gọi REST API của BE trong test E2E (Playwright APIRequestContext).
import type { APIRequestContext } from '@playwright/test';
import { BE_URL } from './env';
import { type Role, state, user } from './state';

export interface CallOptions {
  /** Gọi với token của tài khoản kiểm thử; null/undefined = không đăng nhập. */
  as?: Role | null;
  /** Token tùy ý (ghi đè `as`). */
  token?: string;
  body?: unknown;
  /** Body thô (vd. JSON hỏng) – gửi với Content-Type: application/json. */
  raw?: string;
  headers?: Record<string, string>;
  maxRedirects?: number;
}

export interface CallResult<T = any> {
  status: number;
  body: T;
  headers: Record<string, string>;
  ms: number;
}

export async function call<T = any>(request: APIRequestContext, method: string, path: string, options: CallOptions = {}): Promise<CallResult<T>> {
  const headers: Record<string, string> = { ...(options.headers ?? {}) };
  const token = options.token ?? (options.as ? user(options.as).accessToken : undefined);
  if (token) headers.Authorization = `Bearer ${token}`;
  let data: string | undefined;
  if (options.raw !== undefined) data = options.raw;
  else if (options.body !== undefined) data = JSON.stringify(options.body);
  if (data !== undefined) headers['Content-Type'] = 'application/json';

  const started = Date.now();
  const response = await request.fetch(`${BE_URL}${path}`, {
    method,
    headers,
    data,
    maxRedirects: options.maxRedirects,
    failOnStatusCode: false,
  });
  const ms = Date.now() - started;
  const text = await response.text();
  let body: any = text;
  try {
    body = text ? JSON.parse(text) : undefined;
  } catch {
    // giữ nguyên text
  }
  return { status: response.status(), body, headers: response.headers(), ms };
}

export const rand = () => Math.random().toString(36).slice(2, 10);

/** Ngày theo giờ Việt Nam (giống BE: todayVN) cộng offset, dạng YYYY-MM-DD. */
export function dayVN(offsetDays = 0) {
  const date = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(date);
}

export type ProjectRoleName = 'admin' | 'member' | 'viewer';

export interface TestProject {
  id: string;
  title: string;
}

/**
 * Tạo dự án do `owner` sở hữu và thêm thành viên theo vai trò.
 *   makeProject(request, { manager: 'admin', member: 'member', viewer: 'viewer' })
 */
export async function makeProject(
  request: APIRequestContext,
  members: Partial<Record<Role, ProjectRoleName>> = {},
  overrides: Record<string, unknown> = {},
  owner: Role = 'owner',
): Promise<TestProject> {
  const title = `E2E-Prj-${rand()}`;
  const created = await call(request, 'POST', '/api/projects', { as: owner, body: { title, description: 'Dự án kiểm thử tự động', ...overrides } });
  if (created.status !== 201) throw new Error(`makeProject: ${created.status} ${JSON.stringify(created.body)}`);
  const project: TestProject = { id: created.body.data.id, title: created.body.data.title };
  for (const [role, projectRole] of Object.entries(members)) {
    const added = await call(request, 'POST', `/api/projects/${project.id}/members`, {
      as: owner,
      body: { userId: user(role as Role).id, role: projectRole },
    });
    if (added.status !== 201) throw new Error(`makeProject member ${role}: ${added.status} ${JSON.stringify(added.body)}`);
  }
  return project;
}

/** Tạo công việc trong dự án (mặc định bởi owner). */
export async function makeTask(request: APIRequestContext, projectId: string, body: Record<string, unknown> = {}, as: Role = 'owner') {
  const created = await call(request, 'POST', `/api/projects/${projectId}/tasks`, { as, body: { title: `E2E-Task-${rand()}`, ...body } });
  if (created.status !== 201) throw new Error(`makeTask: ${created.status} ${JSON.stringify(created.body)}`);
  return created.body.data as { id: string; title: string; todos: { id: string; content: string; position: number }[]; [key: string]: any };
}

export const runId = () => state().runId;
