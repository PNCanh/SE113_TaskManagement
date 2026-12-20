// FF – Feature flag (14) · NTF – Thông báo (13) · SRCH – Tìm kiếm (5) · ADM – Quản trị (12) · SEC – Bảo mật (7) · NFR – Phi chức năng (5)
import { expect, test } from '@playwright/test';
import { call, dayVN, makeProject, makeTask, rand, runId, type TestProject } from '../../support/api';
import { FE_URL, PASSWORD, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../../support/env';
import { user } from '../../support/state';

type Req = Parameters<typeof call>[0];

// ---------------------------------------------------------------- FF
test.describe('FF – Feature flag theo dự án', () => {
  let P: TestProject;
  test.beforeAll(async ({ request }) => {
    P = await makeProject(request, { manager: 'admin', member: 'member', viewer: 'viewer' });
  });
  const flags = (path = '') => `/api/projects/${P.id}/feature-flags${path}`;
  const createFlag = async (request: Req, body: Record<string, unknown>, as: Parameters<typeof makeTask>[3] = 'owner', projectId = P.id) => {
    const res = await call(request, 'POST', `/api/projects/${projectId}/feature-flags`, { as, body });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body.data as { id: string; key: string; name: string; enabled: boolean };
  };

  test('ST-FF-01 | Tạo flag chỉ có tên | key tự sinh không dấu, mặc định tắt', async ({ request }) => {
    const res = await call(request, 'POST', flags(), { as: 'owner', body: { name: 'Giao diện mới (Beta)' } });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ name: 'Giao diện mới (Beta)', key: 'giao-dien-moi-beta', enabled: false, projectId: P.id });
  });

  test('ST-FF-02 | Tạo flag trùng tên | key tự thêm hậu tố -2', async ({ request }) => {
    const name = `Trùng ${rand()}`;
    const first = await createFlag(request, { name });
    const second = await createFlag(request, { name });
    expect(second.key).toBe(`${first.key}-2`);
  });

  test("ST-FF-03 | key tường minh không hợp lệ ('-abc', chữ hoa có dấu cách) | 400", async ({ request }) => {
    expect((await call(request, 'POST', flags(), { as: 'owner', body: { name: 'X', key: '-abc' } })).status).toBe(400);
    expect((await call(request, 'POST', flags(), { as: 'owner', body: { name: 'X', key: 'A B' } })).status).toBe(400);
  });

  test('ST-FF-04 | key tường minh trùng | 409', async ({ request }) => {
    const key = `e2e-dup-${rand()}`;
    await createFlag(request, { name: 'A', key });
    expect((await call(request, 'POST', flags(), { as: 'owner', body: { name: 'B', key } })).status).toBe(409);
  });

  // DEF-S-04: unique (project_id, key) tính cả flag đã xóa mềm → 409 (kết quả mong đợi: Fail).
  test('ST-FF-05 | Tạo lại flag với key của flag ĐÃ XÓA | được phép (201)', async ({ request }) => {
    const key = `e2e-del-${rand()}`;
    const flag = await createFlag(request, { name: 'A', key });
    expect((await call(request, 'DELETE', flags(`/${flag.id}`), { as: 'owner' })).status).toBe(204);
    const again = await call(request, 'POST', flags(), { as: 'owner', body: { name: 'A lại', key } });
    expect(again.status).toBe(201);
  });

  test('ST-FF-06 | Tên rỗng | 400; tên 201 ký tự → 400', async ({ request }) => {
    expect((await call(request, 'POST', flags(), { as: 'owner', body: { name: '' } })).status).toBe(400);
    expect((await call(request, 'POST', flags(), { as: 'owner', body: { name: 'n'.repeat(201) } })).status).toBe(400);
  });

  test('ST-FF-07 | Thành viên (member) tạo flag | 403; quản lý tạo flag → 201', async ({ request }) => {
    expect((await call(request, 'POST', flags(), { as: 'member', body: { name: `M-${rand()}` } })).status).toBe(403);
    expect((await call(request, 'POST', flags(), { as: 'manager', body: { name: `Mgr-${rand()}` } })).status).toBe(201);
  });

  test('ST-FF-08 | Member bật/tắt flag | 200; viewer → 403', async ({ request }) => {
    const flag = await createFlag(request, { name: `Toggle-${rand()}` });
    const on = await call(request, 'PATCH', flags(`/${flag.id}`), { as: 'member', body: { enabled: true } });
    expect(on.status).toBe(200);
    expect(on.body.data.enabled).toBe(true);
    expect((await call(request, 'PATCH', flags(`/${flag.id}`), { as: 'viewer', body: { enabled: false } })).status).toBe(403);
  });

  test('ST-FF-09 | Xem flag theo id hoặc key; danh sách sắp theo tên, không gồm flag đã xóa', async ({ request }) => {
    const suffix = rand();
    const b = await createFlag(request, { name: `Xem-b-${suffix}` });
    const a = await createFlag(request, { name: `Xem-a-${suffix}` });
    const byId = await call(request, 'GET', flags(`/${a.id}`), { as: 'viewer' });
    expect(byId.status).toBe(200);
    expect(byId.body.data.key).toBe(a.key);
    const byKey = await call(request, 'GET', flags(`/${a.key}`), { as: 'viewer' });
    expect(byKey.status).toBe(200);
    expect(byKey.body.data.id).toBe(a.id);

    const removed = await createFlag(request, { name: `Xem-c-${suffix}` });
    expect((await call(request, 'DELETE', flags(`/${removed.id}`), { as: 'owner' })).status).toBe(204);
    const list = await call(request, 'GET', flags(), { as: 'viewer' });
    expect(list.status).toBe(200);
    const names: string[] = list.body.data.map((flag: { name: string }) => flag.name);
    expect(names).not.toContain(removed.name);
    expect(names.indexOf(a.name)).toBeLessThan(names.indexOf(b.name));
  });

  test('ST-FF-10 | Gắn flag đang bật cho công việc | 201; flag đang tắt → 400', async ({ request }) => {
    const on = await createFlag(request, { name: `On-${rand()}`, enabled: true });
    const off = await createFlag(request, { name: `Off-${rand()}` });
    const task = await makeTask(request, P.id, { featureFlagId: on.id });
    expect(task.featureFlagId).toBe(on.id);
    expect(task.featureFlag).toMatchObject({ id: on.id, enabled: true, deleted: false });
    const res = await call(request, 'POST', `/api/projects/${P.id}/tasks`, { as: 'owner', body: { title: 'x', featureFlagId: off.id } });
    expect(res.status).toBe(400);
  });

  test('ST-FF-11 | Gắn flag của dự án khác | 400', async ({ request }) => {
    const Q = await makeProject(request);
    const f = await createFlag(request, { name: 'Khác', enabled: true }, 'owner', Q.id);
    const res = await call(request, 'POST', `/api/projects/${P.id}/tasks`, { as: 'owner', body: { title: 'x', featureFlagId: f.id } });
    expect(res.status).toBe(400);
  });

  test('ST-FF-12 | Xóa mềm flag: công việc đã gắn vẫn giữ flag (deleted=true), sửa task vẫn giữ được flag cũ', async ({ request }) => {
    const f = await createFlag(request, { name: `Del-${rand()}`, enabled: true });
    const t = await makeTask(request, P.id, { featureFlagId: f.id });
    expect((await call(request, 'DELETE', flags(`/${f.id}`), { as: 'owner' })).status).toBe(204);

    const detail = await call(request, 'GET', `/api/tasks/${t.id}`, { as: 'owner' });
    expect(detail.body.data.featureFlagId).toBe(f.id);
    expect(detail.body.data.featureFlag.deleted).toBe(true);

    const keep = await call(request, 'PATCH', `/api/tasks/${t.id}`, { as: 'owner', body: { title: `${t.title}!`, featureFlagId: f.id } });
    expect(keep.status).toBe(200);
    expect(keep.body.data.featureFlagId).toBe(f.id);

    const clear = await call(request, 'PATCH', `/api/tasks/${t.id}`, { as: 'owner', body: { featureFlagId: null } });
    expect(clear.status).toBe(200);
    expect(clear.body.data.featureFlagId).toBeNull();
  });

  test('ST-FF-13 | Member xóa flag | 403; flag không tồn tại → 404', async ({ request }) => {
    const flag = await createFlag(request, { name: `NoDel-${rand()}` });
    expect((await call(request, 'DELETE', flags(`/${flag.id}`), { as: 'member' })).status).toBe(403);
    expect((await call(request, 'GET', flags('/khong-co-flag'), { as: 'owner' })).status).toBe(404);
  });

  test('ST-FF-14 | Người ngoài xem flag của dự án | 404', async ({ request }) => {
    expect((await call(request, 'GET', flags(), { as: 'outsider' })).status).toBe(404);
  });
});

// ---------------------------------------------------------------- NTF
// Thông báo cận hạn / trễ hạn được sinh khi người dùng gọi GET /api/notifications lần đầu
// (BE giới hạn 5 phút/lần/người dùng), nên outsider không được gọi API thông báo trước beforeAll.
test.describe.serial('NTF – Thông báo', () => {
  let P: TestProject;
  const T: Record<'overdue' | 'soon' | 'far' | 'assigned', { id: string; title: string }> = {} as never;
  const outsider = () => user('outsider').id;
  const list = async (request: Req, query = '', as: 'outsider' | 'member' = 'outsider') => {
    const res = await call(request, 'GET', `/api/notifications${query}`, { as });
    expect(res.status).toBe(200);
    return res.body as { data: { id: string; type: string; title: string; read: boolean; taskId: string | null; data: Record<string, any> }[]; meta: { unreadCount: number; total: number } };
  };

  test.beforeAll(async ({ request }) => {
    P = await makeProject(request, { outsider: 'member' });
    T.overdue = await makeTask(request, P.id, { title: 'E2E-NTF quá hạn', dueDate: dayVN(-1), assigneeIds: [outsider()] });
    T.soon = await makeTask(request, P.id, { title: 'E2E-NTF cận hạn', dueDate: dayVN(1), assigneeIds: [outsider()] });
    T.far = await makeTask(request, P.id, { title: 'E2E-NTF còn xa', dueDate: dayVN(5), assigneeIds: [outsider()] });
    T.assigned = await makeTask(request, P.id, { title: 'E2E-NTF giao việc', assigneeIds: [outsider()] });
  });

  test("ST-NTF-01 | Được giao việc | nhận thông báo 'task_assigned'", async ({ request }) => {
    const body = await list(request, '?type=task_assigned');
    const mine = body.data.find((n) => n.taskId === T.assigned.id);
    expect(mine).toBeTruthy();
    expect(mine!.title).toBe(`Bạn được giao công việc "${T.assigned.title}"`);
  });

  test('ST-NTF-02 | Sinh thông báo trễ hạn (task_overdue) và cận hạn ≤ 1 ngày (task_due_soon); +5 ngày thì không', async ({ request }) => {
    const { data } = await list(request, '?pageSize=100');
    const of = (taskId: string) => data.filter((n) => n.taskId === taskId).map((n) => n.type);
    expect(of(T.overdue.id)).toContain('task_overdue');
    expect(of(T.soon.id)).toContain('task_due_soon');
    expect(of(T.far.id)).not.toContain('task_due_soon');
    expect(of(T.far.id)).not.toContain('task_overdue');
  });

  test("ST-NTF-03 | Người khác đổi trạng thái việc mình được giao | 'task_status_changed'", async ({ request }) => {
    expect((await call(request, 'PATCH', `/api/tasks/${T.assigned.id}`, { as: 'owner', body: { status: 'in_progress' } })).status).toBe(200);
    const { data } = await list(request, '?type=task_status_changed');
    expect(data.some((n) => n.taskId === T.assigned.id)).toBe(true);
  });

  test('ST-NTF-04 | Tự mình sửa việc | không tự nhận thông báo', async ({ request }) => {
    const before = (await list(request, '?type=task_updated')).data.filter((n) => n.taskId === T.far.id).length;
    expect((await call(request, 'PATCH', `/api/tasks/${T.far.id}`, { as: 'outsider', body: { description: 'tự sửa' } })).status).toBe(200);
    const after = (await list(request, '?type=task_updated')).data.filter((n) => n.taskId === T.far.id).length;
    expect(after).toBe(before);
  });

  test("ST-NTF-05 | Bị gỡ khỏi việc | 'task_unassigned'", async ({ request }) => {
    const task = await makeTask(request, P.id, { assigneeIds: [outsider()] });
    expect((await call(request, 'PATCH', `/api/tasks/${task.id}`, { as: 'owner', body: { assigneeIds: [] } })).status).toBe(200);
    const { data } = await list(request, '?type=task_unassigned');
    expect(data.some((n) => n.taskId === task.id)).toBe(true);
  });

  test("ST-NTF-06 | Việc bị xóa | người được giao nhận 'task_deleted'", async ({ request }) => {
    const task = await makeTask(request, P.id, { title: `E2E-NTF-del-${rand()}`, assigneeIds: [outsider()] });
    expect((await call(request, 'DELETE', `/api/tasks/${task.id}`, { as: 'owner' })).status).toBe(204);
    const { data } = await list(request, '?type=task_deleted');
    expect(data.some((n) => n.data?.task_id === task.id && n.title.includes(task.title))).toBe(true);
  });

  test('ST-NTF-07 | Đánh dấu đã đọc / chưa đọc 1 thông báo; unread-count thay đổi tương ứng', async ({ request }) => {
    const count = async () => (await call(request, 'GET', '/api/notifications/unread-count', { as: 'outsider' })).body.data.unreadCount as number;
    const target = (await list(request, '?unread=true')).data[0];
    expect(target).toBeTruthy();
    const before = await count();

    const read = await call(request, 'PATCH', `/api/notifications/${target.id}/read`, { as: 'outsider', body: {} });
    expect(read.status).toBe(200);
    expect(read.body.data.read).toBe(true);
    expect(await count()).toBe(before - 1);

    const unread = await call(request, 'PATCH', `/api/notifications/${target.id}/read`, { as: 'outsider', body: { read: false } });
    expect(unread.body.data.read).toBe(false);
    expect((await list(request, '?unread=true&pageSize=100')).data.map((n) => n.id)).toContain(target.id);
  });

  test('ST-NTF-08 | Đánh dấu tất cả đã đọc | unreadCount = 0', async ({ request }) => {
    const res = await call(request, 'POST', '/api/notifications/read-all', { as: 'outsider' });
    expect(res.status).toBe(200);
    expect(res.body.data.unreadCount).toBe(0);
    const body = await list(request, '?unread=true');
    expect(body.data).toEqual([]);
    expect(body.meta.unreadCount).toBe(0);
  });

  test('ST-NTF-09 | Xóa thông báo | 204, không còn trong danh sách', async ({ request }) => {
    const target = (await list(request)).data[0];
    expect((await call(request, 'DELETE', `/api/notifications/${target.id}`, { as: 'outsider' })).status).toBe(204);
    expect((await list(request, '?pageSize=100')).data.map((n) => n.id)).not.toContain(target.id);
  });

  test('ST-NTF-10 | Không đọc/sửa được thông báo của người khác | 404', async ({ request }) => {
    const target = (await list(request)).data[0];
    expect((await call(request, 'PATCH', `/api/notifications/${target.id}/read`, { as: 'member', body: {} })).status).toBe(404);
    expect((await call(request, 'PATCH', '/api/notifications/abc/read', { as: 'member', body: {} })).status).toBe(404);
    // thông báo của outsider không bị đổi
    expect((await list(request)).data.find((n) => n.id === target.id)!.read).toBe(target.read);
  });

  test("ST-NTF-11 | Tắt 'Thông báo trong ứng dụng' | không nhận thông báo mới", async ({ request }) => {
    expect((await call(request, 'PATCH', '/api/me', { as: 'outsider', body: { notifyInApp: false } })).status).toBe(200);
    let task: { id: string };
    try {
      task = await makeTask(request, P.id, { assigneeIds: [outsider()] });
    } finally {
      expect((await call(request, 'PATCH', '/api/me', { as: 'outsider', body: { notifyInApp: true } })).status).toBe(200);
    }
    const { data } = await list(request, '?type=task_assigned&pageSize=100');
    expect(data.some((n) => n.taskId === task!.id)).toBe(false);
  });

  test.skip('ST-NTF-12 | Tác vụ nền quét hạn chót định kỳ (DEADLINE_SCAN_MINUTES) sinh thông báo cận hạn / trễ hạn cho mọi người dùng', () => {
    // Thủ công (Untested): môi trường kiểm thử tắt tác vụ nền (DEADLINE_SCAN_MINUTES=0); hàm SQL đã được kiểm tra qua ST-NTF-02.
  });

  test.skip("ST-NTF-13 | Nhận thông báo qua email khi bật 'Nhận thông báo qua email'", () => {
    // N/A: tính năng chưa triển khai (giao diện ghi '(sắp có)').
  });
});

// ---------------------------------------------------------------- SRCH
test.describe('SRCH – Tìm kiếm toàn cục', () => {
  test('ST-SRCH-01 | Tìm theo tên dự án và tên công việc trong dự án mình tham gia', async ({ request }) => {
    const P = await makeProject(request, { member: 'member' });
    const task = await makeTask(request, P.id, { title: `${P.title} việc` });
    const res = await call(request, 'GET', `/api/search?q=${encodeURIComponent(P.title)}`, { as: 'member' });
    expect(res.status).toBe(200);
    expect(res.body.data.projects.map((p: { id: string }) => p.id)).toContain(P.id);
    expect(res.body.data.tasks.map((t: { id: string }) => t.id)).toContain(task.id);
  });

  test('ST-SRCH-02 | Không thấy dự án/công việc của dự án mình không tham gia', async ({ request }) => {
    const P = await makeProject(request);
    await makeTask(request, P.id, { title: `${P.title} việc` });
    const res = await call(request, 'GET', `/api/search?q=${encodeURIComponent(P.title)}`, { as: 'outsider' });
    expect(res.status).toBe(200);
    expect(res.body.data.projects).toEqual([]);
    expect(res.body.data.tasks).toEqual([]);
  });

  test('ST-SRCH-03 | Tìm người dùng theo email', async ({ request }) => {
    const res = await call(request, 'GET', `/api/search?q=${encodeURIComponent(user('member').email)}`, { as: 'owner' });
    expect(res.status).toBe(200);
    expect(res.body.data.users.map((u: { id: string }) => u.id)).toContain(user('member').id);
  });

  test('ST-SRCH-04 | Từ khóa 1 ký tự | kết quả rỗng; limit tối đa 10', async ({ request }) => {
    const short = await call(request, 'GET', '/api/search?q=a', { as: 'member' });
    expect(short.status).toBe(200);
    expect(short.body.data).toEqual({ projects: [], tasks: [], users: [] });
    const big = await call(request, 'GET', '/api/search?q=e2e&limit=50', { as: 'owner' });
    expect(big.status).toBe(200);
    for (const group of ['projects', 'tasks', 'users']) expect(big.body.data[group].length, group).toBeLessThanOrEqual(10);
  });

  test("ST-SRCH-05 | Từ khóa chứa ký tự đặc biệt PostgREST (',', '(', ')') không gây lỗi 500", async ({ request }) => {
    const res = await call(request, 'GET', `/api/search?q=${encodeURIComponent('a,b)(c')}`, { as: 'owner' });
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('users');
  });
});

// ---------------------------------------------------------------- ADM
// Không dùng serial: ST-ADM-08 là ca Fail có chủ đích (DEF-S-09), các ca sau vẫn phải chạy (workers = 1 nên vẫn đúng thứ tự).
test.describe('ADM – Quản trị người dùng', () => {
  const login = (request: Req, email: string) => call(request, 'POST', '/api/auth/login', { body: { email, password: PASSWORD } });

  test('ST-ADM-01 | User thường gọi API quản trị | 403', async ({ request }) => {
    expect((await call(request, 'GET', '/api/admin/users', { as: 'member' })).status).toBe(403);
  });

  test('ST-ADM-02 | Admin xem danh sách, lọc theo từ khóa', async ({ request }) => {
    const res = await call(request, 'GET', `/api/admin/users?q=${encodeURIComponent(user('member').email)}`, { as: 'admin' });
    expect(res.status).toBe(200);
    expect(res.body.data.map((u: { id: string }) => u.id)).toEqual([user('member').id]);
    expect(res.body.meta.total).toBe(1);
  });

  test('ST-ADM-03 | Admin xem chi tiết 1 user; id không hợp lệ | 400', async ({ request }) => {
    const res = await call(request, 'GET', `/api/admin/users/${user('member').id}`, { as: 'admin' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: user('member').id, email: user('member').email, roleCode: 'user' });
    expect((await call(request, 'GET', '/api/admin/users/abc', { as: 'admin' })).status).toBe(400);
  });

  test('ST-ADM-04 | Admin tạo tài khoản trùng email | 409', async ({ request }) => {
    const res = await call(request, 'POST', '/api/admin/users', { as: 'admin', body: { fullName: 'Dup', email: user('member').email, password: PASSWORD } });
    expect(res.status).toBe(409);
  });

  test('ST-ADM-05 | Admin tạo tài khoản dữ liệu sai (email sai, mật khẩu 7 ký tự) | 400', async ({ request }) => {
    expect((await call(request, 'POST', '/api/admin/users', { as: 'admin', body: { fullName: 'X', email: 'sai' } })).status).toBe(400);
    const res = await call(request, 'POST', '/api/admin/users', {
      as: 'admin',
      body: { fullName: 'X', email: `tf.e2e.x.${runId()}@taskflow.local`, password: 'Ab@1234' },
    });
    expect(res.status).toBe(400);
  });

  test('ST-ADM-06 | Admin tạo tài khoản vai trò Admin | user mới có roleCode=admin', async ({ request }) => {
    const email = `tf.e2e.newadmin.${runId()}@taskflow.local`;
    const res = await call(request, 'POST', '/api/admin/users', { as: 'admin', body: { fullName: 'E2E New Admin', email, role: 'Admin', password: PASSWORD } });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    expect(res.body.data).toMatchObject({ email, roleCode: 'admin' });
  });

  test('ST-ADM-07 | Admin tự hạ quyền / tự khóa / tự xóa mình | 403', async ({ request }) => {
    const self = `/api/admin/users/${user('admin').id}`;
    expect((await call(request, 'PATCH', self, { as: 'admin', body: { role: 'user' } })).status).toBe(403);
    expect((await call(request, 'PATCH', self, { as: 'admin', body: { status: 'banned' } })).status).toBe(403);
    expect((await call(request, 'DELETE', self, { as: 'admin' })).status).toBe(403);
  });

  // DEF-S-09: Supabase thu hồi phiên/từ chối đăng nhập trước khi BE kiểm tra trạng thái (token cũ → 401) nên không trả 403 'Tài khoản đã bị khóa.' (kết quả mong đợi: Fail).
  test("ST-ADM-08 | Khóa tài khoản: token cũ bị từ chối; đăng nhập lại | 403 'Tài khoản đã bị khóa.'", async ({ request }) => {
    const v = user('victim');
    const ban = await call(request, 'PATCH', `/api/admin/users/${v.id}`, { as: 'admin', body: { status: 'banned', statusReason: 'E2E' } });
    expect(ban.status).toBe(200);
    expect(ban.body.data).toMatchObject({ statusCode: 'banned', statusReason: 'E2E' });

    const me = await call(request, 'GET', '/api/me', { token: v.accessToken });
    expect(me.status).toBe(403);

    const res = await login(request, v.email);
    expect(res.status).toBe(403);
    expect(res.body.error.message).toBe('Tài khoản đã bị khóa.');
  });

  test('ST-ADM-09 | Mở khóa tài khoản | đăng nhập lại được', async ({ request }) => {
    const v = user('victim');
    const res = await call(request, 'PATCH', `/api/admin/users/${v.id}`, { as: 'admin', body: { status: 'active' } });
    expect(res.status).toBe(200);
    expect(res.body.data.statusCode).toBe('active');
    const again = await login(request, v.email);
    expect(again.status, JSON.stringify(again.body)).toBe(200);
  });

  test('ST-ADM-10 | Xóa mềm tài khoản | status deleted, không thể đăng nhập; lọc status=deleted thấy user', async ({ request }) => {
    const v = user('victim');
    const del = await call(request, 'DELETE', `/api/admin/users/${v.id}`, { as: 'admin' });
    expect(del.status).toBe(200);
    expect(del.body.data.statusCode).toBe('deleted');
    expect((await login(request, v.email)).status).not.toBe(200);
    const found = await call(request, 'GET', `/api/admin/users?status=deleted&q=${encodeURIComponent(v.email)}`, { as: 'admin' });
    expect(found.body.data.map((u: { id: string }) => u.id)).toContain(v.id);
    const active = await call(request, 'GET', `/api/admin/users?q=${encodeURIComponent(v.email)}`, { as: 'admin' });
    expect(active.body.data.map((u: { id: string }) => u.id)).not.toContain(v.id);
  });

  test('ST-ADM-11 | Tài khoản bị xóa không được thêm vào dự án | 404', async ({ request }) => {
    const P = await makeProject(request);
    const res = await call(request, 'POST', `/api/projects/${P.id}/members`, { as: 'owner', body: { userId: user('victim').id } });
    expect(res.status).toBe(404);
  });

  test('ST-ADM-12 | Cập nhật không có trường nào | 400; giá trị status không hợp lệ → 400', async ({ request }) => {
    const target = `/api/admin/users/${user('member').id}`;
    expect((await call(request, 'PATCH', target, { as: 'admin', body: {} })).status).toBe(400);
    expect((await call(request, 'PATCH', target, { as: 'admin', body: { status: 'xyz' } })).status).toBe(400);
  });
});

// ---------------------------------------------------------------- SEC
test.describe('SEC – Bảo mật / kiểm soát truy cập', () => {
  test('ST-SEC-01 | Gọi thẳng Supabase REST bằng token user không đọc được dữ liệu dự án người khác (RLS)', async ({ request }) => {
    const P = await makeProject(request);
    await makeTask(request, P.id);
    expect((await call(request, 'GET', `/api/projects/${P.id}/tasks`, { as: 'outsider' })).status).toBe(404);

    expect(SUPABASE_URL, 'Thiếu SUPABASE_URL trong .env').toBeTruthy();
    expect(SUPABASE_PUBLISHABLE_KEY, 'Thiếu SUPABASE_PUBLISHABLE_KEY trong .env').toBeTruthy();
    const headers = { apikey: SUPABASE_PUBLISHABLE_KEY!, Authorization: `Bearer ${user('outsider').accessToken}` };
    for (const path of [`projects?id=eq.${P.id}&select=id`, `tasks?project_id=eq.${P.id}&select=id`]) {
      const res = await request.get(`${SUPABASE_URL}/rest/v1/${path}`, { headers, failOnStatusCode: false });
      expect(res.status(), path).toBe(200);
      expect(await res.json(), path).toEqual([]);
    }
  });

  test('ST-SEC-02 | CORS chỉ cho phép origin đã khai báo', async ({ request }) => {
    const allowed = await call(request, 'GET', '/health', { headers: { Origin: FE_URL } });
    expect(allowed.headers['access-control-allow-origin']).toBe(FE_URL);
    const evil = await call(request, 'GET', '/health', { headers: { Origin: 'http://evil.example.com' } });
    expect(evil.headers['access-control-allow-origin']).toBeUndefined();
  });

  test('ST-SEC-03 | Callback OAuth không mở chuyển hướng tới domain lạ (open redirect)', async ({ request }) => {
    const res = await call(request, 'GET', '/api/auth/callback?flow=khong-ton-tai&code=x&redirectTo=http://evil.example.com', { maxRedirects: 0 });
    expect([302, 303, 307]).toContain(res.status);
    expect(res.headers.location.startsWith(`${FE_URL}/`)).toBe(true);
    expect(res.headers.location).not.toContain('evil.example.com');
  });

  test('ST-SEC-04 | Đường dẫn API không tồn tại | 404 JSON', async ({ request }) => {
    const res = await call(request, 'GET', '/api/khong-ton-tai', { as: 'member' });
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toContain('application/json');
    expect(res.body.error.message).toBeTruthy();
  });

  // DEF-S-05: body vượt giới hạn 1MB bị errorHandler trả 500 thay vì 413 (kết quả mong đợi: Fail).
  test('ST-SEC-05 | Body JSON > 1MB | 413 (không phải 500)', async ({ request }) => {
    const res = await call(request, 'PATCH', '/api/me', { as: 'member', body: { fullName: 'x'.repeat(1_100_000) } });
    expect(res.status).toBe(413);
  });

  test('ST-SEC-06 | Viewer gọi trực tiếp API xóa công việc | 403 (UI ẩn nút không đủ, BE phải chặn)', async ({ request }) => {
    const P = await makeProject(request, { viewer: 'viewer' });
    const task = await makeTask(request, P.id);
    expect((await call(request, 'DELETE', `/api/tasks/${task.id}`, { as: 'viewer' })).status).toBe(403);
    expect((await call(request, 'GET', `/api/tasks/${task.id}`, { as: 'owner' })).status).toBe(200);
  });

  test('ST-SEC-07 | Dữ liệu đầu vào chứa HTML/script được lưu nguyên văn (FE render dạng text)', async ({ request }) => {
    const P = await makeProject(request);
    const title = '<img src=x onerror=alert(1)>';
    const task = await makeTask(request, P.id, { title });
    expect(task.title).toBe(title);
    expect((await call(request, 'GET', `/api/tasks/${task.id}`, { as: 'owner' })).body.data.title).toBe(title);
  });
});

// ---------------------------------------------------------------- NFR
test.describe('NFR – Phi chức năng', () => {
  test('ST-NFR-01 | GET /health < 200ms', async ({ request }) => {
    await call(request, 'GET', '/health'); // làm nóng kết nối
    const res = await call(request, 'GET', '/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
    expect(res.ms).toBeLessThan(200);
  });

  test('ST-NFR-02 | GET /projects < 2s; GET /tasks?pageSize=100 < 2s', async ({ request }) => {
    const projects = await call(request, 'GET', '/api/projects', { as: 'owner' });
    expect(projects.status).toBe(200);
    expect(projects.ms).toBeLessThan(2000);
    const tasks = await call(request, 'GET', '/api/tasks?pageSize=100', { as: 'owner' });
    expect(tasks.status).toBe(200);
    expect(tasks.ms).toBeLessThan(2000);
  });

  test('ST-NFR-03 | 20 yêu cầu song song GET /me đều thành công', async ({ request }) => {
    const results = await Promise.all(Array.from({ length: 20 }, () => call(request, 'GET', '/api/me', { as: 'member' })));
    expect(results.map((res) => res.status)).toEqual(Array(20).fill(200));
  });

  test.skip('ST-NFR-04 | Tương thích trình duyệt Firefox, Edge, Safari', () => {
    // Thủ công (Untested): đợt này chỉ cài Chromium; có thể bật thêm project firefox/webkit trong playwright.config.ts.
  });

  test.skip('ST-NFR-05 | Kiểm thử tải: 100 người dùng đồng thời thao tác danh sách công việc', () => {
    // Thủ công (Untested): dùng k6/JMeter; ngoài phạm vi đợt này (Supabase gói miễn phí, tránh ảnh hưởng dữ liệu thật).
  });
});
