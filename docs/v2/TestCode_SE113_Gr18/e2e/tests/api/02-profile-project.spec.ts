// PROF – Hồ sơ cá nhân (10) · PRJ – Quản lý dự án (26) · MEM – Thành viên dự án (18)
import { expect, test } from '@playwright/test';
import { call, dayVN, makeProject, makeTask, rand } from '../../support/api';
import { user } from '../../support/state';

// ---------------------------------------------------------------- PROF
test.describe('PROF – Hồ sơ cá nhân', () => {
  const restoreName = (request: Parameters<typeof call>[0]) =>
    call(request, 'PATCH', '/api/me', { as: 'member', body: { fullName: user('member').fullName } });

  test('ST-PROF-01 | Xem hồ sơ của mình', async ({ request }) => {
    const res = await call(request, 'GET', '/api/me', { as: 'member' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: user('member').id, email: user('member').email, roleCode: 'user', statusCode: 'active' });
  });

  test('ST-PROF-02 | Cập nhật họ tên (có khoảng trắng đầu/cuối) | được trim', async ({ request }) => {
    const name = `  ${user('member').fullName} (sửa)  `;
    const res = await call(request, 'PATCH', '/api/me', { as: 'member', body: { fullName: name } });
    expect(res.status).toBe(200);
    expect(res.body.data.fullName).toBe(name.trim());
    expect((await restoreName(request)).status).toBe(200);
  });

  test('ST-PROF-03 | Họ tên rỗng | 400', async ({ request }) => {
    const res = await call(request, 'PATCH', '/api/me', { as: 'member', body: { fullName: '   ' } });
    expect(res.status).toBe(400);
  });

  test('ST-PROF-04 | Họ tên 121 ký tự (biên trên + 1) | 400', async ({ request }) => {
    const res = await call(request, 'PATCH', '/api/me', { as: 'member', body: { fullName: 'a'.repeat(121) } });
    expect(res.status).toBe(400);
  });

  test('ST-PROF-05 | Họ tên đúng 120 ký tự (biên trên) | 200', async ({ request }) => {
    const res = await call(request, 'PATCH', '/api/me', { as: 'member', body: { fullName: 'b'.repeat(120) } });
    expect(res.status).toBe(200);
    expect(res.body.data.fullName).toHaveLength(120);
    expect((await restoreName(request)).status).toBe(200);
  });

  test('ST-PROF-06 | avatarUrl không phải http(s) | 400', async ({ request }) => {
    const res = await call(request, 'PATCH', '/api/me', { as: 'member', body: { avatarUrl: 'javascript:alert(1)' } });
    expect(res.status).toBe(400);
    expect(res.body.error.details.field).toBe('avatarUrl');
  });

  test('ST-PROF-07 | Bật/tắt cài đặt thông báo (boolean)', async ({ request }) => {
    const off = await call(request, 'PATCH', '/api/me', { as: 'member', body: { notifyInApp: false, notifyEmail: true } });
    expect(off.status).toBe(200);
    expect(off.body.data).toMatchObject({ notifyInApp: false, notifyEmail: true });
    const on = await call(request, 'PATCH', '/api/me', { as: 'member', body: { notifyInApp: true, notifyEmail: false } });
    expect(on.status).toBe(200);
    expect(on.body.data).toMatchObject({ notifyInApp: true, notifyEmail: false });
  });

  test('ST-PROF-08 | notifyInApp không phải boolean | 400', async ({ request }) => {
    const res = await call(request, 'PATCH', '/api/me', { as: 'member', body: { notifyInApp: 'yes' } });
    expect(res.status).toBe(400);
  });

  test("ST-PROF-09 | Body rỗng | 400 'Không có thông tin nào để cập nhật.'", async ({ request }) => {
    const res = await call(request, 'PATCH', '/api/me', { as: 'member', body: {} });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Không có thông tin nào để cập nhật.');
  });

  test('ST-PROF-10 | Không thể tự nâng quyền admin qua PATCH /me (trường lạ bị bỏ qua)', async ({ request }) => {
    const res = await call(request, 'PATCH', '/api/me', {
      as: 'member',
      body: { fullName: user('member').fullName, systemRole: 'admin', system_role: 'admin' },
    });
    expect(res.status).toBe(200);
    expect(res.body.data.roleCode).toBe('user');
    const admin = await call(request, 'GET', '/api/admin/users', { as: 'member' });
    expect(admin.status).toBe(403);
  });
});

// ---------------------------------------------------------------- PRJ
test.describe('PRJ – Dự án', () => {
  test('ST-PRJ-01 | Tạo dự án hợp lệ | 201, người tạo là Chủ dự án, tiến độ 0%', async ({ request }) => {
    const res = await call(request, 'POST', '/api/projects', {
      as: 'owner',
      body: { title: `E2E-Prj-${rand()}`, description: 'Mô tả', startDate: dayVN(0), endDate: dayVN(30) },
    });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ ownerId: user('owner').id, owner: user('owner').fullName, myRole: 'owner', progress: 0, totalTasks: 0, archived: false });
  });

  test('ST-PRJ-02 | Tạo dự án thiếu tên | 400', async ({ request }) => {
    const res = await call(request, 'POST', '/api/projects', { as: 'owner', body: { title: '', description: 'x' } });
    expect(res.status).toBe(400);
  });

  test('ST-PRJ-03 | Ngày kết thúc trước ngày bắt đầu | 400', async ({ request }) => {
    const res = await call(request, 'POST', '/api/projects', { as: 'owner', body: { title: `E2E-Prj-${rand()}`, startDate: dayVN(5), endDate: dayVN(1) } });
    expect(res.status).toBe(400);
    expect(res.body.error.details.field).toBe('endDate');
  });

  test('ST-PRJ-04 | Ngày kết thúc = ngày bắt đầu (biên) | 201', async ({ request }) => {
    const res = await call(request, 'POST', '/api/projects', { as: 'owner', body: { title: `E2E-Prj-${rand()}`, startDate: dayVN(3), endDate: dayVN(3) } });
    expect(res.status).toBe(201);
  });

  test('ST-PRJ-05 | Ngày sai định dạng (31/12/2026) | 400', async ({ request }) => {
    const res = await call(request, 'POST', '/api/projects', { as: 'owner', body: { title: `E2E-Prj-${rand()}`, startDate: '31/12/2026' } });
    expect(res.status).toBe(400);
  });

  test('ST-PRJ-06 | Ngày không tồn tại (2026-02-30) | 400', async ({ request }) => {
    const res = await call(request, 'POST', '/api/projects', { as: 'owner', body: { title: `E2E-Prj-${rand()}`, startDate: '2026-02-30' } });
    expect(res.status).toBe(400);
  });

  test("ST-PRJ-07 | Tạo dự án kèm thành viên theo email | thành viên có vai trò 'member'", async ({ request }) => {
    const res = await call(request, 'POST', '/api/projects', { as: 'owner', body: { title: `E2E-Prj-${rand()}`, members: [user('member').email] } });
    expect(res.status).toBe(201);
    const member = res.body.data.memberList.find((item: { id: string }) => item.id === user('member').id);
    expect(member?.role).toBe('member');
  });

  test('ST-PRJ-08 | Tạo dự án với thành viên không tồn tại | 404, không tạo dự án dở dang', async ({ request }) => {
    const title = `E2E-Prj-Ghost-${rand()}`;
    const res = await call(request, 'POST', '/api/projects', { as: 'owner', body: { title, members: ['khong.ton.tai@taskflow.local'] } });
    expect(res.status).toBe(404);
    const list = await call(request, 'GET', `/api/projects?archived=all&q=${encodeURIComponent(title)}`, { as: 'owner' });
    expect(list.body.data).toHaveLength(0);
  });

  test('ST-PRJ-09 | members không phải mảng | 400', async ({ request }) => {
    const res = await call(request, 'POST', '/api/projects', { as: 'owner', body: { title: `E2E-Prj-${rand()}`, members: 'abc' } });
    expect(res.status).toBe(400);
  });

  test('ST-PRJ-10 | Danh sách dự án chỉ gồm dự án mình tham gia', async ({ request }) => {
    const p = await makeProject(request);
    const mine = await call(request, 'GET', '/api/projects', { as: 'owner' });
    expect(mine.body.data.map((item: { id: string }) => item.id)).toContain(p.id);
    const others = await call(request, 'GET', '/api/projects', { as: 'outsider' });
    expect(others.status).toBe(200);
    expect(others.body.data.map((item: { id: string }) => item.id)).not.toContain(p.id);
  });

  test('ST-PRJ-11 | Người ngoài xem chi tiết dự án | 404', async ({ request }) => {
    const p = await makeProject(request);
    expect((await call(request, 'GET', `/api/projects/${p.id}`, { as: 'outsider' })).status).toBe(404);
  });

  test('ST-PRJ-12 | projectId không phải UUID | 404', async ({ request }) => {
    expect((await call(request, 'GET', '/api/projects/abc', { as: 'owner' })).status).toBe(404);
  });

  test('ST-PRJ-13 | Chi tiết dự án trả quyền đúng theo vai trò (owner/admin/member/viewer)', async ({ request }) => {
    const p = await makeProject(request, { manager: 'admin', member: 'member', viewer: 'viewer' });
    const expected = {
      owner: { canEdit: true, canManage: true, canDelete: true },
      manager: { canEdit: true, canManage: true, canDelete: false },
      member: { canEdit: true, canManage: false, canDelete: false },
      viewer: { canEdit: false, canManage: false, canDelete: false },
    } as const;
    for (const [role, permissions] of Object.entries(expected)) {
      const res = await call(request, 'GET', `/api/projects/${p.id}`, { as: role as keyof typeof expected });
      expect(res.status, role).toBe(200);
      expect(res.body.data.permissions, role).toEqual(permissions);
    }
  });

  test('ST-PRJ-14 | Quản lý (admin dự án) sửa tên/mô tả dự án | 200', async ({ request }) => {
    const p = await makeProject(request, { manager: 'admin' });
    const res = await call(request, 'PATCH', `/api/projects/${p.id}`, { as: 'manager', body: { title: `${p.title} (sửa)`, description: 'Mô tả mới' } });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ title: `${p.title} (sửa)`, description: 'Mô tả mới' });
  });

  test('ST-PRJ-15 | Thành viên sửa dự án | 403', async ({ request }) => {
    const p = await makeProject(request, { member: 'member' });
    expect((await call(request, 'PATCH', `/api/projects/${p.id}`, { as: 'member', body: { title: 'Hack' } })).status).toBe(403);
  });

  test('ST-PRJ-16 | PATCH chỉ endDate trước startDate hiện có | 400', async ({ request }) => {
    const p = await makeProject(request, {}, { startDate: dayVN(5), endDate: dayVN(10) });
    const res = await call(request, 'PATCH', `/api/projects/${p.id}`, { as: 'owner', body: { endDate: dayVN(1) } });
    expect(res.status).toBe(400);
    expect(res.body.error.details.field).toBe('endDate');
  });

  test('ST-PRJ-17 | PATCH body rỗng | 400', async ({ request }) => {
    const p = await makeProject(request);
    expect((await call(request, 'PATCH', `/api/projects/${p.id}`, { as: 'owner', body: {} })).status).toBe(400);
  });

  test('ST-PRJ-18 | Lưu trữ / bỏ lưu trữ dự án; lọc archived=true|false|all', async ({ request }) => {
    const p = await makeProject(request);
    const ids = async (archived: string) =>
      (await call(request, 'GET', `/api/projects?archived=${archived}`, { as: 'owner' })).body.data.map((item: { id: string }) => item.id);

    const archived = await call(request, 'POST', `/api/projects/${p.id}/archive`, { as: 'owner' });
    expect(archived.status).toBe(200);
    expect(archived.body.data.archived).toBe(true);
    expect(await ids('false')).not.toContain(p.id);
    expect(await ids('true')).toContain(p.id);
    expect(await ids('all')).toContain(p.id);

    const restored = await call(request, 'POST', `/api/projects/${p.id}/unarchive`, { as: 'owner' });
    expect(restored.status).toBe(200);
    expect(restored.body.data.archived).toBe(false);
    expect(await ids('false')).toContain(p.id);
  });

  test('ST-PRJ-19 | Thành viên lưu trữ dự án | 403', async ({ request }) => {
    const p = await makeProject(request, { member: 'member' });
    expect((await call(request, 'POST', `/api/projects/${p.id}/archive`, { as: 'member' })).status).toBe(403);
  });

  test('ST-PRJ-20 | Dự án đã lưu trữ: không thêm được công việc mới | 400', async ({ request }) => {
    const p = await makeProject(request);
    await call(request, 'POST', `/api/projects/${p.id}/archive`, { as: 'owner' });
    const res = await call(request, 'POST', `/api/projects/${p.id}/tasks`, { as: 'owner', body: { title: 'Task mới' } });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Dự án đã lưu trữ, không thể thêm công việc.');
  });

  // DEF-S-01: PATCH /api/tasks/:id không kiểm tra dự án đã lưu trữ (kết quả mong đợi: Fail).
  test('ST-PRJ-21 | Dự án đã lưu trữ là chỉ xem: sửa công việc cũ phải bị từ chối', async ({ request }) => {
    const p = await makeProject(request);
    const task = await makeTask(request, p.id);
    await call(request, 'POST', `/api/projects/${p.id}/archive`, { as: 'owner' });
    const res = await call(request, 'PATCH', `/api/tasks/${task.id}`, { as: 'owner', body: { title: 'Sửa sau khi lưu trữ' } });
    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  test('ST-PRJ-22 | Quản lý (admin dự án) xóa dự án | 403', async ({ request }) => {
    const p = await makeProject(request, { manager: 'admin' });
    expect((await call(request, 'DELETE', `/api/projects/${p.id}`, { as: 'manager' })).status).toBe(403);
  });

  test('ST-PRJ-23 | Chủ dự án xóa dự án | 204, xem lại → 404 (xóa kèm công việc)', async ({ request }) => {
    const p = await makeProject(request);
    const task = await makeTask(request, p.id);
    expect((await call(request, 'DELETE', `/api/projects/${p.id}`, { as: 'owner' })).status).toBe(204);
    expect((await call(request, 'GET', `/api/projects/${p.id}`, { as: 'owner' })).status).toBe(404);
    expect((await call(request, 'GET', `/api/tasks/${task.id}`, { as: 'owner' })).status).toBe(404);
  });

  test('ST-PRJ-24 | Tiến độ dự án = số task Hoàn thành / tổng (làm tròn)', async ({ request }) => {
    const p = await makeProject(request);
    await makeTask(request, p.id, { status: 'done' });
    await makeTask(request, p.id, { status: 'done' });
    await makeTask(request, p.id);
    const res = await call(request, 'GET', `/api/projects/${p.id}`, { as: 'owner' });
    expect(res.body.data).toMatchObject({ totalTasks: 3, completedTasks: 2, progress: 67, tasksCount: '2/3 công việc' });
  });

  test('ST-PRJ-25 | Tìm dự án theo từ khóa q (không phân biệt hoa thường)', async ({ request }) => {
    const p = await makeProject(request);
    const res = await call(request, 'GET', `/api/projects?q=${encodeURIComponent(p.title.toUpperCase())}`, { as: 'owner' });
    expect(res.status).toBe(200);
    expect(res.body.data.map((item: { id: string }) => item.id)).toEqual([p.id]);
  });

  test('ST-PRJ-26 | Admin hệ thống xem mọi dự án (scope=all); user thường bị bỏ qua scope', async ({ request }) => {
    const p = await makeProject(request);
    const admin = await call(request, 'GET', '/api/projects?scope=all&archived=all', { as: 'admin' });
    expect(admin.status).toBe(200);
    expect(admin.body.data.map((item: { id: string }) => item.id)).toContain(p.id);
    const outsider = await call(request, 'GET', '/api/projects?scope=all', { as: 'outsider' });
    expect(outsider.body.data.map((item: { id: string }) => item.id)).not.toContain(p.id);
  });
});

// ---------------------------------------------------------------- MEM
test.describe('MEM – Thành viên dự án', () => {
  const roleOf = (members: { id: string; role: string }[], id: string) => members.find((item) => item.id === id)?.role;

  test('ST-MEM-01 | Chủ dự án thêm thành viên theo email với vai trò viewer | 201', async ({ request }) => {
    const p = await makeProject(request);
    const res = await call(request, 'POST', `/api/projects/${p.id}/members`, { as: 'owner', body: { email: user('viewer').email, role: 'viewer' } });
    expect(res.status).toBe(201);
    expect(roleOf(res.body.data, user('viewer').id)).toBe('viewer');
  });

  test('ST-MEM-02 | Thêm thành viên đã có | 409', async ({ request }) => {
    const p = await makeProject(request, { member: 'member' });
    expect((await call(request, 'POST', `/api/projects/${p.id}/members`, { as: 'owner', body: { userId: user('member').id } })).status).toBe(409);
  });

  test("ST-MEM-03 | Thêm thành viên vai trò 'owner' | 400", async ({ request }) => {
    const p = await makeProject(request);
    expect((await call(request, 'POST', `/api/projects/${p.id}/members`, { as: 'owner', body: { userId: user('member').id, role: 'owner' } })).status).toBe(400);
  });

  test("ST-MEM-04 | Thêm thành viên vai trò không hợp lệ ('boss') | 400", async ({ request }) => {
    const p = await makeProject(request);
    expect((await call(request, 'POST', `/api/projects/${p.id}/members`, { as: 'owner', body: { userId: user('member').id, role: 'boss' } })).status).toBe(400);
  });

  test('ST-MEM-05 | Thêm email không tồn tại | 404', async ({ request }) => {
    const p = await makeProject(request);
    expect((await call(request, 'POST', `/api/projects/${p.id}/members`, { as: 'owner', body: { email: 'nobody.e2e@taskflow.local' } })).status).toBe(404);
  });

  test('ST-MEM-06 | Thiếu cả userId và email | 400', async ({ request }) => {
    const p = await makeProject(request);
    expect((await call(request, 'POST', `/api/projects/${p.id}/members`, { as: 'owner', body: { role: 'member' } })).status).toBe(400);
  });

  test('ST-MEM-07 | Thành viên thường thêm người khác | 403', async ({ request }) => {
    const p = await makeProject(request, { member: 'member' });
    expect((await call(request, 'POST', `/api/projects/${p.id}/members`, { as: 'member', body: { userId: user('viewer').id } })).status).toBe(403);
  });

  test('ST-MEM-08 | Đổi vai trò member → admin | 200', async ({ request }) => {
    const p = await makeProject(request, { member: 'member' });
    const res = await call(request, 'PATCH', `/api/projects/${p.id}/members/${user('member').id}`, { as: 'owner', body: { role: 'admin' } });
    expect(res.status).toBe(200);
    expect(roleOf(res.body.data, user('member').id)).toBe('admin');
  });

  test('ST-MEM-09 | Đổi vai trò của chủ dự án | 403', async ({ request }) => {
    const p = await makeProject(request, { manager: 'admin' });
    const res = await call(request, 'PATCH', `/api/projects/${p.id}/members/${user('owner').id}`, { as: 'manager', body: { role: 'member' } });
    expect(res.status).toBe(403);
  });

  test('ST-MEM-10 | Chuyển thành viên thành owner | 400', async ({ request }) => {
    const p = await makeProject(request, { member: 'member' });
    const res = await call(request, 'PATCH', `/api/projects/${p.id}/members/${user('member').id}`, { as: 'owner', body: { role: 'owner' } });
    expect(res.status).toBe(400);
  });

  test('ST-MEM-11 | Đổi vai trò người không phải thành viên | 404', async ({ request }) => {
    const p = await makeProject(request);
    const res = await call(request, 'PATCH', `/api/projects/${p.id}/members/${user('outsider').id}`, { as: 'owner', body: { role: 'member' } });
    expect(res.status).toBe(404);
  });

  test('ST-MEM-12 | Quản lý xóa thành viên | 204, thành viên mất quyền xem dự án', async ({ request }) => {
    const p = await makeProject(request, { manager: 'admin', member: 'member' });
    expect((await call(request, 'DELETE', `/api/projects/${p.id}/members/${user('member').id}`, { as: 'manager' })).status).toBe(204);
    expect((await call(request, 'GET', `/api/projects/${p.id}`, { as: 'member' })).status).toBe(404);
  });

  test('ST-MEM-13 | Xóa chủ dự án khỏi dự án | 403', async ({ request }) => {
    const p = await makeProject(request, { manager: 'admin' });
    expect((await call(request, 'DELETE', `/api/projects/${p.id}/members/${user('owner').id}`, { as: 'manager' })).status).toBe(403);
  });

  test('ST-MEM-14 | Thành viên tự rời dự án | 204', async ({ request }) => {
    const p = await makeProject(request, { viewer: 'viewer' });
    expect((await call(request, 'DELETE', `/api/projects/${p.id}/members/${user('viewer').id}`, { as: 'viewer' })).status).toBe(204);
    expect((await call(request, 'GET', `/api/projects/${p.id}`, { as: 'viewer' })).status).toBe(404);
  });

  test('ST-MEM-15 | Thành viên thường xóa thành viên khác | 403', async ({ request }) => {
    const p = await makeProject(request, { member: 'member', viewer: 'viewer' });
    expect((await call(request, 'DELETE', `/api/projects/${p.id}/members/${user('viewer').id}`, { as: 'member' })).status).toBe(403);
  });

  test('ST-MEM-16 | Xem danh sách thành viên (người xem cũng xem được)', async ({ request }) => {
    const p = await makeProject(request, { viewer: 'viewer' });
    const res = await call(request, 'GET', `/api/projects/${p.id}/members`, { as: 'viewer' });
    expect(res.status).toBe(200);
    expect(roleOf(res.body.data, user('owner').id)).toBe('owner');
    expect(roleOf(res.body.data, user('viewer').id)).toBe('viewer');
  });

  test('ST-MEM-17 | Tìm người dùng để mời: loại người đã là thành viên (projectId)', async ({ request }) => {
    const p = await makeProject(request, { member: 'member' });
    const q = encodeURIComponent(user('member').email);
    const all = await call(request, 'GET', `/api/users/search?q=${q}`, { as: 'owner' });
    expect(all.body.data.map((item: { id: string }) => item.id)).toContain(user('member').id);
    const invite = await call(request, 'GET', `/api/users/search?q=${q}&projectId=${p.id}`, { as: 'owner' });
    expect(invite.status).toBe(200);
    expect(invite.body.data.map((item: { id: string }) => item.id)).not.toContain(user('member').id);
  });

  test('ST-MEM-18 | Tìm người dùng với từ khóa < 2 ký tự | danh sách rỗng', async ({ request }) => {
    const res = await call(request, 'GET', '/api/users/search?q=a', { as: 'owner' });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });
});
