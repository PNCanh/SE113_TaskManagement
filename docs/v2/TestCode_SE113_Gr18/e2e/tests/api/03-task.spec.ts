// TSK – Công việc (21) · LST – Danh sách, lọc, sắp xếp, phân trang (16) · TODO – Checklist (10)
import { expect, test } from '@playwright/test';
import { call, dayVN, makeProject, makeTask, rand, type TestProject } from '../../support/api';
import { user } from '../../support/state';

const ids = (rows: { id: string }[]) => rows.map((row) => row.id);
const titles = (rows: { title: string }[]) => rows.map((row) => row.title);

// ---------------------------------------------------------------- TSK
test.describe('TSK – Tạo / sửa / xóa công việc', () => {
  let P: TestProject;
  test.beforeAll(async ({ request }) => {
    P = await makeProject(request, { manager: 'admin', member: 'member', viewer: 'viewer' });
  });
  const create = (request: Parameters<typeof call>[0], body: Record<string, unknown>, as: Parameters<typeof makeTask>[3] = 'owner') =>
    call(request, 'POST', `/api/projects/${P.id}/tasks`, { as, body });

  test("ST-TSK-01 | Tạo công việc chỉ có tiêu đề | mặc định 'Cần làm', 'Trung bình'", async ({ request }) => {
    const res = await create(request, { title: `E2E-Task-${rand()}` }, 'member');
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ status: 'Cần làm', priority: 'Trung bình', dueDate: '', createdById: user('member').id });
  });

  test('ST-TSK-02 | Tạo công việc đầy đủ (nhãn tiếng Việt, hạn, người thực hiện, checklist)', async ({ request }) => {
    const res = await create(request, {
      title: `E2E-Task-${rand()}`,
      description: 'Mô tả',
      status: 'Đang làm',
      priority: 'Khẩn cấp',
      dueDate: dayVN(2),
      assigneeIds: [user('member').id, user('manager').email],
      todos: ['  Bước 1  ', '', 'Bước 2'],
    });
    expect(res.status).toBe(201);
    const task = res.body.data;
    expect(task).toMatchObject({ description: 'Mô tả', status: 'Đang làm', statusCode: 'in_progress', priority: 'Khẩn cấp', priorityCode: 'urgent', dueDate: dayVN(2) });
    expect([...task.assigneeIds].sort()).toEqual([user('member').id, user('manager').id].sort());
    expect(task.todos.map((todo: { content: string; position: number }) => [todo.content, todo.position])).toEqual([
      ['Bước 1', 0],
      ['Bước 2', 1],
    ]);
  });

  test('ST-TSK-03 | Tiêu đề rỗng | 400', async ({ request }) => {
    expect((await create(request, { title: '   ' })).status).toBe(400);
  });

  test('ST-TSK-04 | Tiêu đề 300 ký tự (biên) | 201; 301 ký tự → 400', async ({ request }) => {
    expect((await create(request, { title: 'T'.repeat(300) })).status).toBe(201);
    expect((await create(request, { title: 'T'.repeat(301) })).status).toBe(400);
  });

  test('ST-TSK-05 | Trạng thái không hợp lệ | 400', async ({ request }) => {
    expect((await create(request, { title: `E2E-Task-${rand()}`, status: 'xong' })).status).toBe(400);
  });

  test('ST-TSK-06 | Độ ưu tiên không hợp lệ | 400', async ({ request }) => {
    expect((await create(request, { title: `E2E-Task-${rand()}`, priority: 'critical' })).status).toBe(400);
  });

  test('ST-TSK-07 | Hạn chót sai định dạng | 400', async ({ request }) => {
    expect((await create(request, { title: `E2E-Task-${rand()}`, dueDate: '2026-13-01' })).status).toBe(400);
  });

  test('ST-TSK-08 | Giao việc cho người không thuộc dự án | 400', async ({ request }) => {
    expect((await create(request, { title: `E2E-Task-${rand()}`, assigneeIds: [user('outsider').id] })).status).toBe(400);
  });

  test('ST-TSK-09 | Người xem (viewer) tạo công việc | 403', async ({ request }) => {
    expect((await create(request, { title: `E2E-Task-${rand()}` }, 'viewer')).status).toBe(403);
  });

  test('ST-TSK-10 | Người ngoài tạo công việc | 404', async ({ request }) => {
    expect((await create(request, { title: `E2E-Task-${rand()}` }, 'outsider')).status).toBe(404);
  });

  test('ST-TSK-11 | Xem chi tiết công việc kèm quyền theo vai trò', async ({ request }) => {
    const task = await makeTask(request, P.id, {}, 'member');
    const asMember = await call(request, 'GET', `/api/tasks/${task.id}`, { as: 'member' });
    expect(asMember.status).toBe(200);
    expect(asMember.body.data.permissions).toEqual({ canEdit: true, canDelete: true });
    const asViewer = await call(request, 'GET', `/api/tasks/${task.id}`, { as: 'viewer' });
    expect(asViewer.status).toBe(200);
    expect(asViewer.body.data.permissions).toEqual({ canEdit: false, canDelete: false });
    expect((await call(request, 'GET', `/api/tasks/${task.id}`, { as: 'outsider' })).status).toBe(404);
  });

  test("ST-TSK-12 | Chuyển trạng thái | 'Hoàn thành' ghi completedAt; mở lại → xóa completedAt", async ({ request }) => {
    const task = await makeTask(request, P.id);
    const done = await call(request, 'PATCH', `/api/tasks/${task.id}`, { as: 'member', body: { status: 'done' } });
    expect(done.status).toBe(200);
    expect(done.body.data.status).toBe('Hoàn thành');
    expect(done.body.data.completedAt).toBeTruthy();
    const reopened = await call(request, 'PATCH', `/api/tasks/${task.id}`, { as: 'member', body: { status: 'todo' } });
    expect(reopened.body.data.status).toBe('Cần làm');
    expect(reopened.body.data.completedAt).toBeNull();
  });

  test('ST-TSK-13 | Chuyển đủ 4 trạng thái todo | in_progress→blocked→done (state transition)', async ({ request }) => {
    const task = await makeTask(request, P.id);
    for (const status of ['in_progress', 'blocked', 'done', 'in_progress']) {
      const res = await call(request, 'PATCH', `/api/tasks/${task.id}`, { as: 'owner', body: { status } });
      expect(res.status, status).toBe(200);
      expect(res.body.data.statusCode).toBe(status);
    }
  });

  test('ST-TSK-14 | Đổi người thực hiện (thêm/bớt) và xóa hạn chót (dueDate = null)', async ({ request }) => {
    const task = await makeTask(request, P.id, { assigneeIds: [user('member').id], dueDate: dayVN(5) });
    const res = await call(request, 'PATCH', `/api/tasks/${task.id}`, { as: 'owner', body: { assigneeIds: [user('manager').id], dueDate: null } });
    expect(res.status).toBe(200);
    expect(res.body.data.assigneeIds).toEqual([user('manager').id]);
    expect(res.body.data.dueDate).toBe('');
  });

  test('ST-TSK-15 | PATCH body rỗng | 400', async ({ request }) => {
    const task = await makeTask(request, P.id);
    expect((await call(request, 'PATCH', `/api/tasks/${task.id}`, { as: 'owner', body: {} })).status).toBe(400);
  });

  test("ST-TSK-16 | Viewer sửa công việc | 403 'Bạn chỉ có quyền xem trong dự án này.'", async ({ request }) => {
    const task = await makeTask(request, P.id);
    const res = await call(request, 'PATCH', `/api/tasks/${task.id}`, { as: 'viewer', body: { status: 'done' } });
    expect(res.status).toBe(403);
    expect(res.body.error.message).toBe('Bạn chỉ có quyền xem trong dự án này.');
  });

  test('ST-TSK-17 | Thành viên xóa công việc do người khác tạo | 403', async ({ request }) => {
    const task = await makeTask(request, P.id);
    expect((await call(request, 'DELETE', `/api/tasks/${task.id}`, { as: 'member' })).status).toBe(403);
  });

  test('ST-TSK-18 | Thành viên xóa công việc do mình tạo | 204', async ({ request }) => {
    const task = await makeTask(request, P.id, {}, 'member');
    expect((await call(request, 'DELETE', `/api/tasks/${task.id}`, { as: 'member' })).status).toBe(204);
    expect((await call(request, 'GET', `/api/tasks/${task.id}`, { as: 'member' })).status).toBe(404);
  });

  test('ST-TSK-19 | Quản lý xóa công việc của người khác | 204', async ({ request }) => {
    const task = await makeTask(request, P.id, {}, 'member');
    expect((await call(request, 'DELETE', `/api/tasks/${task.id}`, { as: 'manager' })).status).toBe(204);
  });

  test('ST-TSK-20 | taskId không tồn tại / không phải UUID | 404', async ({ request }) => {
    expect((await call(request, 'GET', '/api/tasks/00000000-0000-4000-8000-000000000000', { as: 'owner' })).status).toBe(404);
    expect((await call(request, 'GET', '/api/tasks/abc', { as: 'owner' })).status).toBe(404);
  });

  test('ST-TSK-21 | Danh sách công việc theo dự án (GET /projects/:id/tasks)', async ({ request }) => {
    const task = await makeTask(request, P.id);
    const res = await call(request, 'GET', `/api/projects/${P.id}/tasks`, { as: 'viewer' });
    expect(res.status).toBe(200);
    expect(ids(res.body.data)).toContain(task.id);
    expect(res.body.data.every((item: { projectId: string }) => item.projectId === P.id)).toBe(true);
  });
});

// ---------------------------------------------------------------- LST
test.describe('LST – Lọc / sắp xếp / phân trang công việc', () => {
  let Q: TestProject;
  const T = {
    overdue: 'E2E-LST quá hạn',
    overdueDone: 'E2E-LST quá hạn đã xong',
    today: 'E2E-LST hôm nay',
    in7: 'E2E-LST 7 ngày',
    in8: 'E2E-LST 8 ngày',
    noDue: 'E2E-LST không hạn',
  };
  const list = (request: Parameters<typeof call>[0], query: string, as: Parameters<typeof makeTask>[3] = 'owner') =>
    call(request, 'GET', `/api/tasks?projectId=${Q.id}&${query}`, { as });

  test.beforeAll(async ({ request }) => {
    Q = await makeProject(request, { member: 'member' });
    await makeTask(request, Q.id, { title: T.overdue, dueDate: dayVN(-2), priority: 'high', assigneeIds: [user('member').id] });
    await makeTask(request, Q.id, { title: T.overdueDone, dueDate: dayVN(-2), status: 'done' });
    await makeTask(request, Q.id, { title: T.today, dueDate: dayVN(0), priority: 'urgent' });
    await makeTask(request, Q.id, { title: T.in7, dueDate: dayVN(7), priority: 'low' });
    await makeTask(request, Q.id, { title: T.in8, dueDate: dayVN(8) });
    await makeTask(request, Q.id, { title: T.noDue, status: 'blocked' }, 'member');
  });

  test('ST-LST-01 | Lọc theo trạng thái (blocked)', async ({ request }) => {
    expect(titles((await list(request, 'status=blocked')).body.data)).toEqual([T.noDue]);
  });

  test('ST-LST-02 | Lọc theo độ ưu tiên bằng nhãn tiếng Việt (Khẩn cấp)', async ({ request }) => {
    expect(titles((await list(request, `priority=${encodeURIComponent('Khẩn cấp')}`)).body.data)).toEqual([T.today]);
  });

  test('ST-LST-03 | due=overdue: hạn < hôm nay và chưa Hoàn thành', async ({ request }) => {
    expect(titles((await list(request, 'due=overdue')).body.data)).toEqual([T.overdue]);
  });

  test('ST-LST-04 | due=today', async ({ request }) => {
    expect(titles((await list(request, 'due=today')).body.data)).toEqual([T.today]);
  });

  test('ST-LST-05 | due=upcoming: từ hôm nay đến +7 ngày (biên 7 có, 8 không)', async ({ request }) => {
    const result = titles((await list(request, 'due=upcoming')).body.data);
    expect(result.sort()).toEqual([T.in7, T.today].sort());
  });

  test('ST-LST-06 | Lọc theo người thực hiện (assigneeId)', async ({ request }) => {
    expect(titles((await list(request, `assigneeId=${user('member').id}`)).body.data)).toEqual([T.overdue]);
  });

  test('ST-LST-07 | mine=true: việc được giao hoặc do mình tạo', async ({ request }) => {
    expect(titles((await list(request, 'mine=true', 'member')).body.data).sort()).toEqual([T.noDue, T.overdue].sort());
  });

  test('ST-LST-08 | Tìm theo từ khóa trong tiêu đề', async ({ request }) => {
    expect(titles((await list(request, `q=${encodeURIComponent('8 ngày')}`)).body.data)).toEqual([T.in8]);
  });

  test('ST-LST-09 | Sắp xếp mặc định theo hạn chót tăng dần, không hạn ở cuối', async ({ request }) => {
    const rows: { dueDate: string; title: string }[] = (await list(request, 'pageSize=50')).body.data;
    expect(rows).toHaveLength(6);
    const dated = rows.filter((row) => row.dueDate).map((row) => row.dueDate);
    expect(dated).toEqual([...dated].sort());
    expect(rows[rows.length - 1].title).toBe(T.noDue);
  });

  test('ST-LST-10 | sort=priority: Khẩn cấp đứng đầu', async ({ request }) => {
    const rows = (await list(request, 'sort=priority')).body.data;
    expect(rows[0].priority).toBe('Khẩn cấp');
  });

  test('ST-LST-11 | Phân trang page=2,pageSize=2 | meta đúng', async ({ request }) => {
    const res = await list(request, 'page=2&pageSize=2');
    expect(res.body.data).toHaveLength(2);
    expect(res.body.meta).toEqual({ page: 2, pageSize: 2, total: 6, pageCount: 3 });
  });

  test('ST-LST-12 | pageSize vượt 100 | bị giới hạn 100', async ({ request }) => {
    expect((await list(request, 'pageSize=1000')).body.meta.pageSize).toBe(100);
  });

  test('ST-LST-13 | projectId không hợp lệ | 400; status không hợp lệ → 400', async ({ request }) => {
    expect((await call(request, 'GET', '/api/tasks?projectId=abc', { as: 'owner' })).status).toBe(400);
    expect((await list(request, 'status=xyz')).status).toBe(400);
  });

  test('ST-LST-14 | Người ngoài lọc theo projectId của dự án khác | danh sách rỗng (RLS)', async ({ request }) => {
    const res = await list(request, '', 'outsider');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  test('ST-LST-15 | Không truyền projectId: bỏ dự án đã lưu trữ, trừ khi includeArchived=true', async ({ request }) => {
    const A = await makeProject(request);
    const title = `E2E-LST-Arch-${rand()}`;
    const task = await makeTask(request, A.id, { title });
    await call(request, 'POST', `/api/projects/${A.id}/archive`, { as: 'owner' });
    const hidden = await call(request, 'GET', `/api/tasks?q=${encodeURIComponent(title)}`, { as: 'owner' });
    expect(ids(hidden.body.data)).not.toContain(task.id);
    const shown = await call(request, 'GET', `/api/tasks?q=${encodeURIComponent(title)}&includeArchived=true`, { as: 'owner' });
    expect(ids(shown.body.data)).toContain(task.id);
  });

  // DEF-S-03: '_' là ký tự đại diện của ILIKE nên "E2E_LST" khớp cả "E2E-LST" (kết quả mong đợi: Fail).
  test("ST-LST-16 | Từ khóa chứa ký tự đại diện '_' phải được hiểu theo nghĩa đen", async ({ request }) => {
    const res = await list(request, 'q=E2E_LST');
    expect(res.status).toBe(200);
    expect(res.body.meta.total).toBe(0);
  });
});

// ---------------------------------------------------------------- TODO
test.describe('TODO – Checklist', () => {
  let P: TestProject;
  test.beforeAll(async ({ request }) => {
    P = await makeProject(request, { member: 'member', viewer: 'viewer' });
  });
  const todoUrl = (taskId: string, todoId?: string) => `/api/tasks/${taskId}/todos${todoId ? `/${todoId}` : ''}`;

  test('ST-TODO-01 | Thêm mục checklist | vị trí tăng dần', async ({ request }) => {
    const task = await makeTask(request, P.id, { todos: ['A'] });
    const res = await call(request, 'POST', todoUrl(task.id), { as: 'member', body: { content: '  B  ' } });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ content: 'B', isDone: false, position: 1 });
  });

  test('ST-TODO-02 | Nội dung rỗng | 400; 501 ký tự → 400; 500 ký tự → 201', async ({ request }) => {
    const task = await makeTask(request, P.id);
    expect((await call(request, 'POST', todoUrl(task.id), { as: 'owner', body: { content: ' ' } })).status).toBe(400);
    expect((await call(request, 'POST', todoUrl(task.id), { as: 'owner', body: { content: 'x'.repeat(501) } })).status).toBe(400);
    expect((await call(request, 'POST', todoUrl(task.id), { as: 'owner', body: { content: 'x'.repeat(500) } })).status).toBe(201);
  });

  test('ST-TODO-03 | Đánh dấu hoàn thành / bỏ hoàn thành', async ({ request }) => {
    const task = await makeTask(request, P.id, { todos: ['A'] });
    const todo = task.todos[0];
    const done = await call(request, 'PATCH', todoUrl(task.id, todo.id), { as: 'member', body: { isDone: true } });
    expect(done.status).toBe(200);
    expect(done.body.data.isDone).toBe(true);
    const undone = await call(request, 'PATCH', todoUrl(task.id, todo.id), { as: 'member', body: { isDone: false } });
    expect(undone.body.data.isDone).toBe(false);
  });

  test('ST-TODO-04 | Sửa nội dung mục checklist', async ({ request }) => {
    const task = await makeTask(request, P.id, { todos: ['A'] });
    const res = await call(request, 'PATCH', todoUrl(task.id, task.todos[0].id), { as: 'owner', body: { content: 'A sửa' } });
    expect(res.status).toBe(200);
    expect(res.body.data.content).toBe('A sửa');
  });

  test('ST-TODO-05 | position âm / không phải số nguyên | 400', async ({ request }) => {
    const task = await makeTask(request, P.id, { todos: ['A'] });
    expect((await call(request, 'PATCH', todoUrl(task.id, task.todos[0].id), { as: 'owner', body: { position: -1 } })).status).toBe(400);
    expect((await call(request, 'PATCH', todoUrl(task.id, task.todos[0].id), { as: 'owner', body: { position: 1.5 } })).status).toBe(400);
  });

  test('ST-TODO-06 | isDone không phải boolean | 400', async ({ request }) => {
    const task = await makeTask(request, P.id, { todos: ['A'] });
    expect((await call(request, 'PATCH', todoUrl(task.id, task.todos[0].id), { as: 'owner', body: { isDone: 'true' } })).status).toBe(400);
  });

  test('ST-TODO-07 | Mục checklist không thuộc công việc | 404', async ({ request }) => {
    const first = await makeTask(request, P.id, { todos: ['A'] });
    const second = await makeTask(request, P.id);
    expect((await call(request, 'PATCH', todoUrl(second.id, first.todos[0].id), { as: 'owner', body: { isDone: true } })).status).toBe(404);
  });

  test('ST-TODO-08 | Xóa mục checklist | 204', async ({ request }) => {
    const task = await makeTask(request, P.id, { todos: ['A', 'B'] });
    const a = task.todos.find((todo) => todo.content === 'A')!;
    expect((await call(request, 'DELETE', todoUrl(task.id, a.id), { as: 'member' })).status).toBe(204);
    const after = await call(request, 'GET', `/api/tasks/${task.id}`, { as: 'owner' });
    expect(after.body.data.todos.map((todo: { content: string }) => todo.content)).toEqual(['B']);
  });

  test('ST-TODO-09 | Viewer thêm/sửa/xóa checklist | 403', async ({ request }) => {
    const task = await makeTask(request, P.id, { todos: ['A'] });
    const todo = task.todos[0];
    expect((await call(request, 'POST', todoUrl(task.id), { as: 'viewer', body: { content: 'x' } })).status).toBe(403);
    expect((await call(request, 'PATCH', todoUrl(task.id, todo.id), { as: 'viewer', body: { isDone: true } })).status).toBe(403);
    expect((await call(request, 'DELETE', todoUrl(task.id, todo.id), { as: 'viewer' })).status).toBe(403);
  });

  test('ST-TODO-10 | todos khi tạo task không phải mảng | 400', async ({ request }) => {
    const res = await call(request, 'POST', `/api/projects/${P.id}/tasks`, { as: 'owner', body: { title: `E2E-Task-${rand()}`, todos: 'A' } });
    expect(res.status).toBe(400);
  });
});
