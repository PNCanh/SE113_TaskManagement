// UI – Kiểm thử giao diện (Chromium 1440×900): AUTH (10) · PRJ (8) · KAN (5) · TSK (3) · GEN (12)
import { expect, test, type Page } from '@playwright/test';
import { call, dayVN, makeProject, makeTask, rand } from '../../support/api';
import { PASSWORD } from '../../support/env';
import { type Role, user } from '../../support/state';

const SESSION_KEY = 'taskflow.session';

/** Ghi phiên đăng nhập (token lấy ở global-setup) vào localStorage rồi mở route. */
async function openAs(page: Page, role: Role, route: string, session?: { accessToken: string; refreshToken: string; expiresAt: number; user: unknown }) {
  const u = user(role);
  const value = session ?? { accessToken: u.accessToken, refreshToken: u.refreshToken, expiresAt: u.expiresAt, user: u.profile };
  await page.goto('/#login');
  await page.evaluate(([key, json]) => localStorage.setItem(key, json), [SESSION_KEY, JSON.stringify(value)] as const);
  await page.goto(`/#${route}`);
  await page.reload();
}

/** Theo dõi request gửi tới BE theo đường dẫn. */
function watchRequests(page: Page, pathPart: string, method = 'POST') {
  const seen: string[] = [];
  page.on('request', (req) => {
    if (req.method() === method && req.url().includes(pathPart)) seen.push(req.url());
  });
  return seen;
}

// ---------------------------------------------------------------- AUTH
test.describe('UI-AUTH – Đăng nhập / đăng ký', () => {
  test('UI-AUTH-01 | Đăng nhập thành công qua form | vào trang Tổng quan', async ({ page }) => {
    await page.goto('/#login');
    await page.locator('#login-email').fill(user('member').email);
    await page.locator('#login-password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Tổng quan công việc' })).toBeVisible();
    expect(await page.evaluate((key) => localStorage.getItem(key) ?? sessionStorage.getItem(key), SESSION_KEY)).toContain(user('member').email);
  });

  test('UI-AUTH-02 | Sai mật khẩu | hiện thông báo lỗi, vẫn ở trang đăng nhập', async ({ page }) => {
    await page.goto('/#login');
    await page.locator('#login-email').fill(user('member').email);
    await page.locator('#login-password').fill('SaiMatKhau1');
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(page.getByText('Email hoặc mật khẩu không đúng.')).toBeVisible();
    await expect(page.locator('#login-email')).toBeVisible();
  });

  test('UI-AUTH-03 | Bỏ trống mật khẩu (chỉ khoảng trắng) | thông báo nhập đầy đủ', async ({ page }) => {
    const calls = watchRequests(page, '/api/auth/login');
    await page.goto('/#login');
    await page.locator('#login-email').fill(user('member').email);
    await page.locator('#login-password').fill('   ');
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(page.getByText('Vui lòng nhập đầy đủ Email và Mật khẩu.')).toBeVisible();
    expect(calls).toEqual([]);
  });

  test('UI-AUTH-04 | Nút hiện/ẩn mật khẩu đổi kiểu ô nhập', async ({ page }) => {
    await page.goto('/#login');
    const input = page.locator('#login-password');
    await expect(input).toHaveAttribute('type', 'password');
    await page.getByRole('button', { name: 'Hiện mật khẩu' }).click();
    await expect(input).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: 'Ẩn mật khẩu' }).click();
    await expect(input).toHaveAttribute('type', 'password');
  });

  test('UI-AUTH-05 | Truy cập trang cần đăng nhập khi chưa đăng nhập | hiện form đăng nhập', async ({ page }) => {
    await page.goto('/#tasks');
    await expect(page.locator('#login-email')).toBeVisible();
  });

  test('UI-AUTH-06 | Đăng xuất | về trang đăng nhập và xóa phiên', async ({ page, request }) => {
    // Dùng phiên đăng nhập riêng để không thu hồi token dùng chung của tài khoản member.
    const login = await call(request, 'POST', '/api/auth/login', { body: { email: user('member').email, password: PASSWORD } });
    expect(login.status).toBe(200);
    await openAs(page, 'member', 'home', { ...login.body.data.session, user: login.body.data.user });
    await page.getByRole('button', { name: new RegExp(user('member').fullName) }).click();
    await page.getByRole('button', { name: /Đăng xuất/ }).click();
    await expect(page.locator('#login-email')).toBeVisible();
    expect(await page.evaluate((key) => localStorage.getItem(key) ?? sessionStorage.getItem(key), SESSION_KEY)).toBeNull();
  });

  // DEF-S-06: placeholder ghi "Tối thiểu 6 ký tự" trong khi quy tắc là ≥ 8 ký tự (kết quả mong đợi: Fail).
  test('UI-AUTH-07 | Trang đăng ký: gợi ý mật khẩu phải khớp quy tắc tối thiểu 8 ký tự', async ({ page }) => {
    await page.goto('/#register');
    await expect(page.locator('#reg-password')).toHaveAttribute('placeholder', /8/);
  });

  test('UI-AUTH-08 | Đăng ký: xác nhận mật khẩu không khớp | báo lỗi, không gọi API', async ({ page }) => {
    const calls = watchRequests(page, '/api/auth/register');
    await page.goto('/#register');
    await page.locator('#reg-fullName').fill('E2E Reg');
    await page.locator('#reg-email').fill('e2e.reg.ui@taskflow.local');
    await page.locator('#reg-password').fill(PASSWORD);
    await page.locator('#reg-confirmPassword').fill(`${PASSWORD}x`);
    await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
    await expect(page.getByText('Mật khẩu xác nhận không khớp.')).toBeVisible();
    expect(calls).toEqual([]);
  });

  test('UI-AUTH-09 | Đăng ký thành công (API giả lập, cần xác thực email) | thông báo kiểm tra email', async ({ page }) => {
    await page.route('**/api/auth/register', (route) =>
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            user: { id: '00000000-0000-4000-8000-000000000001', email: 'e2e.reg.ui@taskflow.local', fullName: 'E2E Reg' },
            session: null,
            needsEmailConfirmation: true,
            message: 'Đăng ký thành công! Vui lòng kiểm tra email để xác thực tài khoản.',
          },
        }),
      }),
    );
    await page.goto('/#register');
    await page.locator('#reg-fullName').fill('E2E Reg');
    await page.locator('#reg-email').fill('e2e.reg.ui@taskflow.local');
    await page.locator('#reg-password').fill(PASSWORD);
    await page.locator('#reg-confirmPassword').fill(PASSWORD);
    await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
    await expect(page.getByText(/kiểm tra email/i)).toBeVisible();
  });

  test('UI-AUTH-10 | Quên mật khẩu: gửi email (API giả lập) | thông báo trung lập', async ({ page }) => {
    await page.route('**/api/auth/forgot-password', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { message: 'Nếu email tồn tại, liên kết đặt lại mật khẩu đã được gửi.' } }),
      }),
    );
    await page.goto('/#forgot-password');
    await page.locator('#reset-email').fill('someone@taskflow.local');
    await page.locator('#reset-email').press('Enter');
    await expect(page.getByRole('heading', { name: 'Đã gửi email' })).toBeVisible();
  });
});

// ---------------------------------------------------------------- PRJ
test.describe('UI-PRJ – Dự án & công việc', () => {
  test('UI-PRJ-01 | Tạo dự án qua form | mở trang chi tiết dự án', async ({ page, request }) => {
    const title = `E2E-UI-Prj-${rand()}`;
    await openAs(page, 'owner', 'projects/new');
    const form = page.locator('form').filter({ has: page.locator('#project-title') });
    await page.locator('#project-title').fill(title);
    await page.locator('#project-description').fill('Tạo từ UI test');
    await form.getByRole('button', { name: 'Tạo dự án' }).click();
    await expect(page).toHaveURL(/#projects\/[0-9a-f-]{36}/);
    await expect(page.getByRole('heading', { name: title })).toBeVisible();

    const list = await call(request, 'GET', `/api/projects?q=${encodeURIComponent(title)}`, { as: 'owner' });
    expect(list.body.data.map((p: { title: string }) => p.title)).toContain(title);
  });

  test('UI-PRJ-02 | Tạo dự án ngày kết thúc trước ngày bắt đầu | bị chặn, không gửi API', async ({ page }) => {
    await openAs(page, 'owner', 'projects/new');
    const calls = watchRequests(page, '/api/projects');
    const form = page.locator('form').filter({ has: page.locator('#project-title') });
    await page.locator('#project-title').fill(`E2E-UI-Prj-${rand()}`);
    await form.getByLabel('Ngày bắt đầu').fill(dayVN(5));
    await form.getByLabel('Ngày kết thúc').fill(dayVN(1));
    await form.getByRole('button', { name: 'Tạo dự án' }).click();
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(/#projects\/new/);
    expect(calls).toEqual([]);
  });

  test('UI-PRJ-03 | Tạo công việc trong dự án | hiển thị trong danh sách công việc của dự án', async ({ page, request }) => {
    const P = await makeProject(request, { member: 'member' });
    const title = `E2E-UI-Task-${rand()}`;
    await openAs(page, 'owner', `projects/${P.id}`);
    await page.getByRole('button', { name: '+ Tạo công việc' }).click();
    await page.locator('#task-title').fill(title);
    await page.locator('#task-priority').selectOption({ label: 'Cao' });
    await page.locator('#task-due-date').fill(dayVN(3));
    await page.getByRole('button', { name: 'Tạo và giao việc' }).click();
    await expect(page.getByText(title).first()).toBeVisible();

    const tasks = await call(request, 'GET', `/api/projects/${P.id}/tasks`, { as: 'owner' });
    expect(tasks.body.data.find((t: { title: string }) => t.title === title)).toMatchObject({ priority: 'Cao', dueDate: dayVN(3) });
  });

  test('UI-PRJ-04 | Người xem (viewer) không thấy nút tạo công việc', async ({ page, request }) => {
    const P = await makeProject(request, { viewer: 'viewer' });
    await openAs(page, 'viewer', `projects/${P.id}`);
    await expect(page.getByRole('heading', { name: P.title })).toBeVisible();
    await expect(page.getByRole('button', { name: '+ Tạo công việc' })).toHaveCount(0);
  });

  test('UI-PRJ-05 | Feature flag: quản lý thêm flag mới trong trang dự án', async ({ page, request }) => {
    const P = await makeProject(request);
    const name = `E2E-UI-Flag-${rand()}`;
    await openAs(page, 'owner', `projects/${P.id}`);
    const input = page.getByLabel('Tên feature flag');
    await input.fill(name);
    await page.locator('form').filter({ has: input }).getByRole('button', { name: 'Thêm' }).click();
    await expect(page.getByText(name).first()).toBeVisible();

    const flags = await call(request, 'GET', `/api/projects/${P.id}/feature-flags`, { as: 'owner' });
    expect(flags.body.data.map((f: { name: string }) => f.name)).toContain(name);
  });

  test('UI-PRJ-06 | Chi tiết công việc: thêm và tick checklist', async ({ page, request }) => {
    const P = await makeProject(request);
    const t = await makeTask(request, P.id, { title: `E2E-UI-Todo-${rand()}` });
    await openAs(page, 'owner', `projects/${P.id}`);
    await page.getByText(t.title).first().click();
    const dialog = page.getByRole('dialog', { name: 'Chi tiết công việc' });
    await expect(dialog).toBeVisible();
    await dialog.getByPlaceholder('Thêm công việc con...').fill('Mục A');
    await dialog.getByRole('button', { name: 'Thêm', exact: true }).click();
    await expect(dialog.getByText('Mục A')).toBeVisible();
    // Checkbox là controlled: trạng thái chỉ đổi sau khi API trả về nên dùng click() rồi chờ checked.
    await dialog.getByRole('checkbox').first().click();
    await expect(dialog.getByRole('checkbox').first()).toBeChecked();

    await expect
      .poll(async () => (await call(request, 'GET', `/api/tasks/${t.id}`, { as: 'owner' })).body.data.todos)
      .toEqual([expect.objectContaining({ content: 'Mục A', isDone: true })]);
  });

  // DEF-S-01: dự án đã lưu trữ vẫn trả permissions.canEdit = true nên modal hiện nút sửa (kết quả mong đợi: Fail).
  test('UI-PRJ-07 | Dự án đã lưu trữ: chi tiết công việc không cho sửa (chỉ xem)', async ({ page, request }) => {
    const P = await makeProject(request);
    const t = await makeTask(request, P.id, { title: `E2E-UI-Arch-${rand()}`, todos: ['A'] });
    expect((await call(request, 'POST', `/api/projects/${P.id}/archive`, { as: 'owner' })).status).toBe(200);
    await openAs(page, 'owner', `kanban/${P.id}`);
    await page.getByRole('button', { name: t.title, exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Chi tiết công việc' });
    await expect(dialog.getByText(t.title).first()).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Sửa công việc' })).toHaveCount(0);
    await expect(dialog.getByPlaceholder('Thêm công việc con...')).toHaveCount(0);
  });

  test.skip('UI-PRJ-08 | Mời thành viên bằng ô tìm kiếm người dùng trong trang thành viên dự án', () => {
    // Thủ công (Untested): chức năng đã kiểm tra ở mức API (ST-MEM-01, ST-MEM-17).
  });
});

// ---------------------------------------------------------------- KAN
test.describe('UI-KAN – Bảng Kanban', () => {
  const column = (page: Page, status: string) => page.getByRole('region', { name: `Cột ${status}` });

  test('UI-KAN-01 | Hiển thị 4 cột trạng thái', async ({ page, request }) => {
    const P = await makeProject(request);
    await openAs(page, 'owner', `kanban/${P.id}`);
    for (const status of ['Cần làm', 'Đang làm', 'Bị chặn', 'Hoàn thành']) await expect(column(page, status)).toBeVisible();
  });

  test("UI-KAN-02 | Kéo thả card từ 'Cần làm' sang 'Đang làm' | lưu trạng thái", async ({ page, request }) => {
    const P = await makeProject(request);
    const t = await makeTask(request, P.id, { title: `E2E-UI-Drag-${rand()}` });
    await openAs(page, 'owner', `kanban/${P.id}`);
    const card = column(page, 'Cần làm').locator('article', { hasText: t.title });
    await expect(card).toBeVisible();
    await card.dragTo(column(page, 'Đang làm'));
    await expect(column(page, 'Đang làm').locator('article', { hasText: t.title })).toBeVisible();
    await expect.poll(async () => (await call(request, 'GET', `/api/tasks/${t.id}`, { as: 'owner' })).body.data.statusCode).toBe('in_progress');
  });

  test('UI-KAN-03 | Nút mũi tên chuyển card sang cột kế tiếp (thao tác bàn phím/không kéo thả)', async ({ page, request }) => {
    const P = await makeProject(request);
    const t = await makeTask(request, P.id, { title: `E2E-UI-Arrow-${rand()}`, status: 'in_progress' });
    await openAs(page, 'owner', `kanban/${P.id}`);
    const card = column(page, 'Đang làm').locator('article', { hasText: t.title });
    await card.hover();
    await page.getByRole('button', { name: `Chuyển "${t.title}" sang Bị chặn` }).click();
    await expect(column(page, 'Bị chặn').locator('article', { hasText: t.title })).toBeVisible();
    await expect.poll(async () => (await call(request, 'GET', `/api/tasks/${t.id}`, { as: 'owner' })).body.data.statusCode).toBe('blocked');
  });

  test('UI-KAN-04 | Tìm trên bảng lọc card theo tiêu đề', async ({ page, request }) => {
    const P = await makeProject(request);
    const suffix = rand();
    const alpha = await makeTask(request, P.id, { title: `E2E-UI-Alpha-${suffix}` });
    const beta = await makeTask(request, P.id, { title: `E2E-UI-Beta-${suffix}` });
    await openAs(page, 'owner', `kanban/${P.id}`);
    await expect(page.locator('article', { hasText: beta.title })).toBeVisible();
    await page.getByLabel('Tìm công việc trên bảng').fill('Alpha');
    await expect(page.locator('article', { hasText: alpha.title })).toBeVisible();
    await expect(page.locator('article', { hasText: beta.title })).toHaveCount(0);
  });

  test('UI-KAN-05 | Viewer: card không kéo được (draggable=false)', async ({ page, request }) => {
    const P = await makeProject(request, { viewer: 'viewer' });
    const t = await makeTask(request, P.id, { title: `E2E-UI-View-${rand()}` });
    await openAs(page, 'viewer', `kanban/${P.id}`);
    const card = page.locator('article', { hasText: t.title });
    await expect(card).toHaveAttribute('draggable', 'false');
    await expect(page.getByRole('button', { name: new RegExp(`^Chuyển "${t.title}"`) })).toHaveCount(0);
  });
});

// ---------------------------------------------------------------- TSK
test.describe('UI-TSK – Trang Công việc', () => {
  test("UI-TSK-01 | Lọc theo trạng thái 'Hoàn thành'", async ({ page, request }) => {
    const P = await makeProject(request);
    const suffix = rand();
    const done = await makeTask(request, P.id, { title: `E2E-UI-Done-${suffix}`, status: 'done' });
    const open = await makeTask(request, P.id, { title: `E2E-UI-Open-${suffix}` });
    await openAs(page, 'owner', 'tasks');
    await page.getByLabel('Lọc theo dự án').selectOption({ label: P.title });
    await page.getByLabel('Lọc theo trạng thái').selectOption({ label: 'Hoàn thành' });
    await expect(page.locator('tr', { hasText: done.title })).toBeVisible();
    await expect(page.locator('tr', { hasText: open.title })).toHaveCount(0);
  });

  test("UI-TSK-02 | Nút 'Hoàn thành' đổi trạng thái ngay (optimistic) và lưu xuống BE", async ({ page, request }) => {
    const P = await makeProject(request);
    const t = await makeTask(request, P.id, { title: `E2E-UI-Toggle-${rand()}` });
    await openAs(page, 'owner', 'tasks');
    await page.getByLabel('Tìm công việc').fill(t.title);
    const row = page.locator('tr', { hasText: t.title });
    await row.getByRole('button', { name: 'Hoàn thành' }).click();
    await expect(row.getByRole('button', { name: 'Mở lại' })).toBeVisible({ timeout: 1000 });
    await expect.poll(async () => (await call(request, 'GET', `/api/tasks/${t.id}`, { as: 'owner' })).body.data.statusCode).toBe('done');
  });

  // DEF-S-07: trang Công việc hiện nút 'Hoàn thành/Mở lại' cho viewer (kết quả mong đợi: Fail).
  test("UI-TSK-03 | Viewer không được thấy nút 'Hoàn thành/Mở lại' trên việc chỉ được xem", async ({ page, request }) => {
    const P = await makeProject(request, { viewer: 'viewer' });
    const t = await makeTask(request, P.id, { title: `E2E-UI-RO-${rand()}` });
    await openAs(page, 'viewer', 'tasks');
    await page.getByLabel('Tìm công việc').fill(t.title);
    const row = page.locator('tr', { hasText: t.title });
    await expect(row).toBeVisible();
    await expect(row.getByRole('button', { name: /^(Hoàn thành|Mở lại)$/ })).toHaveCount(0);
  });
});

// ---------------------------------------------------------------- GEN
test.describe('UI-GEN – Chung', () => {
  test('UI-GEN-01 | Tìm kiếm toàn cục hiển thị dự án khớp từ khóa', async ({ page, request }) => {
    const P = await makeProject(request);
    await openAs(page, 'owner', 'home');
    await page.getByLabel('Tìm kiếm', { exact: true }).fill(P.title);
    await expect(page.getByRole('button', { name: new RegExp(P.title) }).first()).toBeVisible();
  });

  test('UI-GEN-02 | Trang Thông báo hiển thị thông báo được giao việc', async ({ page, request }) => {
    const P = await makeProject(request, { member: 'member' });
    const t = await makeTask(request, P.id, { title: `E2E-UI-Ntf-${rand()}`, assigneeIds: [user('member').id] });
    await openAs(page, 'member', 'notifications');
    await expect(page.getByText(`Bạn được giao công việc "${t.title}"`)).toBeVisible();
  });

  test('UI-GEN-03 | Hồ sơ & Cài đặt: đổi họ tên | lưu thành công', async ({ page, request }) => {
    const name = `E2E Manager UI ${rand()}`;
    try {
      await openAs(page, 'manager', 'settings');
      await page.locator('#profile-name').fill(name);
      await page.getByRole('button', { name: /Lưu hồ sơ/ }).click();
      await expect(page.getByText('Đã cập nhật hồ sơ.')).toBeVisible();
      expect((await call(request, 'GET', '/api/me', { as: 'manager' })).body.data.fullName).toBe(name);
    } finally {
      await call(request, 'PATCH', '/api/me', { as: 'manager', body: { fullName: user('manager').fullName } });
    }
  });

  test("UI-GEN-04 | Menu 'Quản trị người dùng' chỉ hiện với admin hệ thống", async ({ page }) => {
    await openAs(page, 'member', 'home');
    await expect(page.getByRole('heading', { name: 'Tổng quan công việc' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Quản trị người dùng/ })).toHaveCount(0);
    await openAs(page, 'admin', 'home');
    await expect(page.getByRole('button', { name: /Quản trị người dùng/ })).toBeVisible();
  });

  test('UI-GEN-05 | User thường mở thẳng #users không xem được danh sách tài khoản', async ({ page }) => {
    await openAs(page, 'member', 'users');
    await expect(page.getByRole('main')).toContainText('Chỉ quản trị viên hệ thống mới truy cập được trang này.');
    await expect(page.getByText(user('viewer').email)).toHaveCount(0);
  });

  test('UI-GEN-06 | Admin mở Quản trị người dùng thấy tài khoản kiểm thử', async ({ page }) => {
    await openAs(page, 'admin', 'users');
    await page.getByLabel('Tìm người dùng').fill(user('viewer').email);
    await expect(page.getByText(user('viewer').email).first()).toBeVisible();
  });

  // DEF-S-08: nút chỉ đổi trạng thái menu, không mở nội dung trợ giúp nào (kết quả mong đợi: Fail).
  test("UI-GEN-07 | Nút 'Trợ giúp & Phản hồi' mở nội dung trợ giúp", async ({ page }) => {
    await openAs(page, 'member', 'home');
    await page.getByRole('button', { name: 'Trợ giúp & Phản hồi' }).click();
    await expect(page.getByText(/Trợ giúp|Hướng dẫn|Phản hồi/).nth(1)).toBeVisible();
  });

  test('UI-GEN-08 | Giao diện di động 375px: trang đăng nhập không tràn ngang', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto('/#login');
    await expect(page.locator('#login-email')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('UI-GEN-09 | Hiệu năng: trang Tổng quan tải xong dữ liệu < 5s', async ({ page }) => {
    const started = Date.now();
    await openAs(page, 'owner', 'home');
    await expect(page.getByText(/^Xin chào /)).toBeVisible({ timeout: 10_000 });
    expect(Date.now() - started).toBeLessThan(5000);
  });

  test.skip('UI-GEN-10 | Admin khóa / mở khóa tài khoản qua giao diện Quản trị người dùng', () => {
    // Thủ công (Untested): đã kiểm tra ở mức API (ST-ADM-08, ST-ADM-09).
  });

  test.skip('UI-GEN-11 | Kéo thả Kanban trên thiết bị cảm ứng (điện thoại/máy tính bảng)', () => {
    // Thủ công (Untested): HTML5 drag & drop không hỗ trợ cảm ứng; có nút mũi tên thay thế (UI-KAN-03).
  });

  test.skip("UI-GEN-12 | Tổng quan: khối 'Sắp đến hạn (48h)' chỉ đếm việc có hạn trong 48 giờ tới", () => {
    // Thủ công (Untested): sai lệch phát hiện qua review mã nguồn (DEF-S-10) – code dùng hôm nay+2 ngày.
  });
});
