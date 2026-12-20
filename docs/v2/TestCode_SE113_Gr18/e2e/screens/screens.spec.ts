// Chụp ảnh các màn hình TaskFlow để minh họa phần "Đặc tả màn hình" trong SRS_SE113_Gr18.
// Không phải test case: chạy riêng bằng `npm run screens` (dùng chung global-setup/teardown,
// dữ liệu demo bị xóa sau khi chạy). Ảnh lưu ở evidence/screens/*.png.
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { call, dayVN, makeProject, makeTask } from '../support/api';
import { EVIDENCE_DIR } from '../support/env';
import { type Role, user } from '../support/state';

const OUT = path.join(EVIDENCE_DIR, 'screens');
const SESSION_KEY = 'taskflow.session';

async function openAs(page: Page, role: Role, route: string) {
  const u = user(role);
  await page.goto('/#login');
  await page.evaluate(
    ([key, json]) => localStorage.setItem(key, json),
    [SESSION_KEY, JSON.stringify({ accessToken: u.accessToken, refreshToken: u.refreshToken, expiresAt: u.expiresAt, user: u.profile })] as const,
  );
  await page.goto(`/#${route}`);
  await page.reload();
}

const shot = (page: Page, name: string) => page.screenshot({ path: path.join(OUT, `${name}.png`) });

test.describe.configure({ mode: 'serial' });

let projectId = '';
let taskId = '';

test('chuẩn bị dữ liệu demo', async ({ request }) => {
  const project = await makeProject(
    request,
    { manager: 'admin', member: 'member', viewer: 'viewer' },
    { title: 'Website bán hàng TaskFlow', description: 'Xây dựng website bán hàng và trang quản trị', startDate: dayVN(-10), endDate: dayVN(30) },
  );
  projectId = project.id;
  await call(request, 'POST', `/api/projects/${projectId}/feature-flags`, { as: 'owner', body: { name: 'Thanh toán trực tuyến', enabled: true } });
  const samples: Record<string, unknown>[] = [
    { title: 'Thiết kế giao diện trang chủ', status: 'Hoàn thành', priority: 'Cao', dueDate: dayVN(-3) },
    { title: 'Xây dựng API giỏ hàng', status: 'Đang làm', priority: 'Khẩn cấp', dueDate: dayVN(1) },
    { title: 'Tích hợp cổng thanh toán', status: 'Bị chặn', priority: 'Cao', dueDate: dayVN(5) },
    { title: 'Viết tài liệu hướng dẫn', status: 'Cần làm', priority: 'Thấp', dueDate: dayVN(12) },
    { title: 'Kiểm thử trang thanh toán', status: 'Cần làm', priority: 'Trung bình', dueDate: dayVN(-1) },
  ];
  for (const body of samples) {
    const task = await makeTask(request, projectId, {
      ...body,
      description: 'Công việc minh họa cho tài liệu SRS.',
      assigneeIds: [user('member').id],
      todos: ['Phân tích yêu cầu', 'Thực hiện', 'Rà soát'],
    });
    taskId ||= task.id;
  }
});

test('màn hình xác thực', async ({ page }) => {
  await page.goto('/#login');
  await expect(page.locator('#login-email')).toBeVisible();
  await shot(page, '01-login');
  await page.goto('/#register');
  await expect(page.locator('#reg-email')).toBeVisible();
  await shot(page, '02-register');
  await page.goto('/#forgot-password');
  await expect(page.locator('#reset-email')).toBeVisible();
  await shot(page, '03-forgot-password');
});

test('màn hình chính và dự án', async ({ page }) => {
  await openAs(page, 'member', 'home');
  await expect(page.getByRole('heading', { name: 'Tổng quan công việc' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  await shot(page, '04-home');
  await openAs(page, 'owner', 'projects');
  await page.waitForLoadState('networkidle');
  await shot(page, '05-projects');
  await openAs(page, 'owner', 'projects/new');
  await page.waitForLoadState('networkidle');
  await shot(page, '06-project-create');
  await openAs(page, 'owner', `projects/${projectId}`);
  await expect(page.getByText('Website bán hàng TaskFlow').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  await shot(page, '07-project-detail');
  await page.screenshot({ path: path.join(OUT, '07b-project-detail-full.png'), fullPage: true });
});

test('màn hình công việc và Kanban', async ({ page }) => {
  await openAs(page, 'member', 'tasks');
  await page.waitForLoadState('networkidle');
  await shot(page, '08-tasks');
  await page.getByRole('button', { name: 'Chi tiết' }).first().click();
  const dialog = page.getByRole('dialog').first();
  await expect(dialog.getByText('Đang tải chi tiết công việc...')).toHaveCount(0, { timeout: 20000 });
  await expect(dialog.getByText(/Checklist/)).toBeVisible({ timeout: 20000 });
  await page.waitForTimeout(500);
  await shot(page, '09-task-detail');
  await openAs(page, 'owner', `kanban/${projectId}`);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(800);
  await shot(page, '10-kanban');
});

test('màn hình thông báo, cài đặt, quản trị, tìm kiếm', async ({ page }) => {
  await openAs(page, 'member', 'notifications');
  await page.waitForLoadState('networkidle');
  await shot(page, '11-notifications');
  await openAs(page, 'member', 'settings');
  await page.waitForLoadState('networkidle');
  await shot(page, '12-settings');
  await openAs(page, 'admin', 'users');
  await page.waitForLoadState('networkidle');
  await shot(page, '13-users');
  await openAs(page, 'owner', 'home');
  await page.waitForLoadState('networkidle');
  await page.getByPlaceholder('Tìm kiếm dự án, công việc, thành viên...').fill('Website');
  await page.waitForTimeout(1500);
  await shot(page, '14-global-search');
});
