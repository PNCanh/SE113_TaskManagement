# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: ui\ui.spec.ts >> UI-PRJ – Dự án & công việc >> UI-PRJ-07 | Dự án đã lưu trữ: chi tiết công việc không cho sửa (chỉ xem)
- Location: e2e\tests\ui\ui.spec.ts:225:3

# Error details

```
Error: expect(locator).toHaveCount(expected) failed

Locator:  getByRole('dialog', { name: 'Chi tiết công việc' }).getByRole('button', { name: 'Sửa công việc' })
Expected: 0
Received: 1
Timeout:  10000ms

Call log:
  - Expect "toHaveCount" getByRole('dialog', { name: 'Chi tiết công việc' }).getByRole('button', { name: 'Sửa công việc' }) with timeout 10000ms
  - waiting for getByRole('dialog', { name: 'Chi tiết công việc' }).getByRole('button', { name: 'Sửa công việc' })
    24 × locator resolved to 1 element
       - unexpected value "1"

```

# Page snapshot

```yaml
- generic [ref=f1e3]:
  - complementary [ref=f1e4]:
    - generic [ref=f1e5]:
      - generic [ref=f1e11]:
        - generic [ref=f1e12]: TaskFlow
        - generic [ref=f1e13]: Quản trị dự án
      - generic [ref=f1e19] [cursor=pointer]:
        - generic [ref=f1e20]: Không gian của E2E Chủ dự án mxwdmkqb
        - generic [ref=f1e21]: 51 dự án đang hoạt động
      - generic [ref=f1e24]:
        - generic [ref=f1e25]: Không gian làm việc
        - button "Tổng quan" [ref=f1e26] [cursor=pointer]
        - button "Dự án của tôi" [ref=f1e34] [cursor=pointer]
        - button "Công việc 39" [ref=f1e39] [cursor=pointer]:
          - generic [ref=f1e40]: Công việc
          - generic "Công việc chưa xong của bạn" [ref=f1e45]: "39"
        - button "Bảng Kanban" [ref=f1e46] [cursor=pointer]
        - button "Thông báo 3" [ref=f1e51] [cursor=pointer]:
          - generic [ref=f1e52]: Thông báo
          - generic [ref=f1e58]: "3"
    - generic [ref=f1e59]:
      - generic [ref=f1e60]: Hệ thống
      - button "Hồ sơ & Cài đặt" [ref=f1e61] [cursor=pointer]
      - button "Trợ giúp & Phản hồi" [ref=f1e66] [cursor=pointer]
  - generic [ref=f1e71]:
    - banner [ref=f1e72]:
      - generic [ref=f1e74]:
        - searchbox "Tìm kiếm" [ref=f1e75]
        - generic: Ctrl K
      - generic [ref=f1e76]:
        - button "Tạo mới" [ref=f1e77] [cursor=pointer]
        - button "Thông báo" [ref=f1e81] [cursor=pointer]
        - button "ÁM E2E Chủ dự án mxwdmkqb Thành viên" [ref=f1e87] [cursor=pointer]:
          - generic [ref=f1e88]: ÁM
          - generic [ref=f1e89]:
            - generic [ref=f1e90]: E2E Chủ dự án mxwdmkqb
            - generic [ref=f1e91]: Thành viên
    - main [ref=f1e94]:
      - region "Bảng Kanban" [ref=f1e95]:
        - generic [ref=f1e96]:
          - generic [ref=f1e97]:
            - heading "Bảng Kanban" [level=1] [ref=f1e98]
            - paragraph [ref=f1e99]: Kéo thả card giữa các cột để cập nhật trạng thái công việc.
          - generic [ref=f1e100]:
            - generic [ref=f1e101]: Chọn dự án
            - combobox "Chọn dự án" [ref=f1e102]:
              - option "E2E-Prj-t2sb5cd8 (đã lưu trữ)" [selected]
              - option "E2E-Prj-2mulwwqj"
              - option "E2E-Prj-i7x5z16k"
              - option "E2E-Prj-s8ingwt3"
              - option "E2E-Prj-ia68pfmp"
              - option "E2E-UI-Prj-20g3b09y"
              - option "E2E-Prj-4l8gapb0"
              - option "E2E-Prj-514r3k9k"
              - option "E2E-Prj-brlkl973"
              - option "E2E-Prj-0yoripvt"
              - option "E2E-Prj-jq9yzoei"
              - option "E2E-Prj-cpxmglr2"
              - option "E2E-Prj-ta8em0zp"
              - option "E2E-Prj-r7c9qoi9"
              - option "E2E-Prj-c9g4p3ss"
              - option "E2E-Prj-4c8r7zha"
              - option "E2E-Prj-6dkq7od7"
              - option "E2E-Prj-mwuy7tfc (đã lưu trữ)"
              - option "E2E-Prj-ik62onta"
              - option "E2E-Prj-glvnxyip"
              - option "E2E-Prj-ell5sv2r"
              - option "E2E-Prj-bh151b1l"
              - option "E2E-Prj-lr42akt9"
              - option "E2E-Prj-os4s006n"
              - option "E2E-Prj-tcmkaq1g"
              - option "E2E-Prj-uf6tqzx2"
              - option "E2E-Prj-y8bawqkv"
              - option "E2E-Prj-ax1bk4df"
              - option "E2E-Prj-qxxwcx72"
              - option "E2E-Prj-k1ixqzqm"
              - option "E2E-Prj-nvlcg70y"
              - option "E2E-Prj-gzmvpfyy"
              - option "E2E-Prj-3wo15ois"
              - option "E2E-Prj-6ggd7c29"
              - option "E2E-Prj-ir9l3nd3"
              - option "E2E-Prj-qz80s7zi"
              - option "E2E-Prj-02qzit9y"
              - option "E2E-Prj-5gnnt92u"
              - option "E2E-Prj-ms624y11"
              - option "E2E-Prj-e1wubiop"
              - option "E2E-Prj-eljaxr08"
              - option "E2E-Prj-e0ayudb3 (đã lưu trữ)"
              - option "E2E-Prj-uyiiudpj (đã lưu trữ)"
              - option "E2E-Prj-ta1825yo"
              - option "E2E-Prj-of8cgevg"
              - option "E2E-Prj-rk4ijiaz"
              - option "E2E-Prj-5koh7q6d"
              - option "E2E-Prj-ha2m0t9h"
              - option "E2E-Prj-8mjhvab7 (sửa)"
              - option "E2E-Prj-v1s8dpc7"
              - option "E2E-Prj-bxhumizq"
              - option "E2E-Prj-vycdqyqy"
              - option "E2E-Prj-ath9a2p4"
              - option "E2E-Prj-zg6ebt3d"
              - option "E2E-Prj-t5q2dgtv"
            - button "Chi tiết dự án" [ref=f1e103] [cursor=pointer]
            - button "+ Tạo công việc" [disabled] [ref=f1e104]
        - paragraph [ref=f1e105]: Dự án đã được lưu trữ — bảng chỉ cho phép xem.
        - generic [ref=f1e106]:
          - generic [ref=f1e107]:
            - generic [ref=f1e108]: 1 công việc
            - generic [ref=f1e109]: Tiến độ 0%
            - generic "Chú thích màu theo mức ưu tiên" [ref=f1e110]:
              - generic [ref=f1e111]: Thấp
              - generic [ref=f1e113]: Trung bình
              - generic [ref=f1e115]: Cao
              - generic [ref=f1e117]: Khẩn cấp
          - generic [ref=f1e119]:
            - textbox "Tìm công việc trên bảng" [ref=f1e120]:
              - /placeholder: Tìm trên bảng...
            - combobox "Lọc theo ưu tiên" [ref=f1e121]:
              - option "Mọi ưu tiên" [selected]
              - option "Thấp"
              - option "Trung bình"
              - option "Cao"
              - option "Khẩn cấp"
            - generic [ref=f1e122]:
              - checkbox "Việc của tôi" [ref=f1e123]
              - text: Việc của tôi
        - generic [ref=f1e124]:
          - region "Cột Cần làm" [ref=f1e125]:
            - generic [ref=f1e126]:
              - heading "Cần làm" [level=2] [ref=f1e127]
              - generic [ref=f1e129]: "1"
            - article [ref=f1e131]:
              - button [active] [ref=f1e132] [cursor=pointer]:
                - paragraph [ref=f1e133]: E2E-UI-Arch-nzwqiiu1
              - generic [ref=f1e134]:
                - generic [ref=f1e135]: Trung bình
                - generic [ref=f1e136]: ☑ 0/1
              - generic "Chưa giao" [ref=f1e138]
          - region "Cột Đang làm" [ref=f1e140]:
            - generic [ref=f1e141]:
              - heading "Đang làm" [level=2] [ref=f1e142]
              - generic [ref=f1e144]: "0"
            - paragraph [ref=f1e146]: Chưa có công việc
          - region "Cột Bị chặn" [ref=f1e147]:
            - generic [ref=f1e148]:
              - heading "Bị chặn" [level=2] [ref=f1e149]
              - generic [ref=f1e151]: "0"
            - paragraph [ref=f1e153]: Chưa có công việc
          - region "Cột Hoàn thành" [ref=f1e154]:
            - generic [ref=f1e155]:
              - heading "Hoàn thành" [level=2] [ref=f1e156]
              - generic [ref=f1e158]: "0"
            - paragraph [ref=f1e160]: Chưa có công việc
        - dialog "Chi tiết công việc" [ref=f1e161]:
          - generic [ref=f1e162]:
            - generic [ref=f1e163]:
              - generic [ref=f1e164]:
                - paragraph [ref=f1e165]: E2E-Prj-t2sb5cd8
                - heading "E2E-UI-Arch-nzwqiiu1" [level=2] [ref=f1e166]
              - button "Đóng" [ref=f1e167] [cursor=pointer]
            - generic [ref=f1e168]:
              - paragraph [ref=f1e169]:
                - generic [ref=f1e170]: "Trạng thái:"
                - text: Cần làm
              - paragraph [ref=f1e171]:
                - generic [ref=f1e172]: "Ưu tiên:"
                - text: Trung bình
              - paragraph [ref=f1e173]: "Hạn: —"
              - paragraph [ref=f1e174]:
                - generic [ref=f1e175]: "Người tạo:"
                - text: E2E Chủ dự án mxwdmkqb
              - paragraph [ref=f1e176]:
                - generic [ref=f1e177]: "Phụ trách:"
                - text: Chưa giao
              - paragraph [ref=f1e178]:
                - generic [ref=f1e179]: "Title flag:"
                - text: Không gắn
            - paragraph [ref=f1e180]: Chưa có mô tả.
            - generic [ref=f1e181]:
              - generic [ref=f1e182]: "Chuyển trạng thái:"
              - combobox [ref=f1e183]:
                - option "Cần làm" [selected]
                - option "Đang làm"
                - option "Bị chặn"
                - option "Hoàn thành"
            - generic [ref=f1e184]:
              - heading "Checklist (0/1)" [level=3] [ref=f1e185]
              - list [ref=f1e186]:
                - listitem [ref=f1e187]:
                  - generic [ref=f1e188]:
                    - checkbox "A" [ref=f1e189]
                    - generic [ref=f1e190]: A
                  - button "Xóa" [ref=f1e191] [cursor=pointer]
              - generic [ref=f1e192]:
                - textbox "Thêm công việc con..." [ref=f1e193]
                - button "Thêm" [ref=f1e194] [cursor=pointer]
            - generic [ref=f1e195]:
              - button "Xóa công việc" [ref=f1e196] [cursor=pointer]
              - button "Sửa công việc" [ref=f1e197] [cursor=pointer]
```

# Test source

```ts
  133 |     );
  134 |     await page.goto('/#forgot-password');
  135 |     await page.locator('#reset-email').fill('someone@taskflow.local');
  136 |     await page.locator('#reset-email').press('Enter');
  137 |     await expect(page.getByRole('heading', { name: 'Đã gửi email' })).toBeVisible();
  138 |   });
  139 | });
  140 | 
  141 | // ---------------------------------------------------------------- PRJ
  142 | test.describe('UI-PRJ – Dự án & công việc', () => {
  143 |   test('UI-PRJ-01 | Tạo dự án qua form | mở trang chi tiết dự án', async ({ page, request }) => {
  144 |     const title = `E2E-UI-Prj-${rand()}`;
  145 |     await openAs(page, 'owner', 'projects/new');
  146 |     const form = page.locator('form').filter({ has: page.locator('#project-title') });
  147 |     await page.locator('#project-title').fill(title);
  148 |     await page.locator('#project-description').fill('Tạo từ UI test');
  149 |     await form.getByRole('button', { name: 'Tạo dự án' }).click();
  150 |     await expect(page).toHaveURL(/#projects\/[0-9a-f-]{36}/);
  151 |     await expect(page.getByRole('heading', { name: title })).toBeVisible();
  152 | 
  153 |     const list = await call(request, 'GET', `/api/projects?q=${encodeURIComponent(title)}`, { as: 'owner' });
  154 |     expect(list.body.data.map((p: { title: string }) => p.title)).toContain(title);
  155 |   });
  156 | 
  157 |   test('UI-PRJ-02 | Tạo dự án ngày kết thúc trước ngày bắt đầu | bị chặn, không gửi API', async ({ page }) => {
  158 |     await openAs(page, 'owner', 'projects/new');
  159 |     const calls = watchRequests(page, '/api/projects');
  160 |     const form = page.locator('form').filter({ has: page.locator('#project-title') });
  161 |     await page.locator('#project-title').fill(`E2E-UI-Prj-${rand()}`);
  162 |     await form.getByLabel('Ngày bắt đầu').fill(dayVN(5));
  163 |     await form.getByLabel('Ngày kết thúc').fill(dayVN(1));
  164 |     await form.getByRole('button', { name: 'Tạo dự án' }).click();
  165 |     await page.waitForTimeout(500);
  166 |     await expect(page).toHaveURL(/#projects\/new/);
  167 |     expect(calls).toEqual([]);
  168 |   });
  169 | 
  170 |   test('UI-PRJ-03 | Tạo công việc trong dự án | hiển thị trong danh sách công việc của dự án', async ({ page, request }) => {
  171 |     const P = await makeProject(request, { member: 'member' });
  172 |     const title = `E2E-UI-Task-${rand()}`;
  173 |     await openAs(page, 'owner', `projects/${P.id}`);
  174 |     await page.getByRole('button', { name: '+ Tạo công việc' }).click();
  175 |     await page.locator('#task-title').fill(title);
  176 |     await page.locator('#task-priority').selectOption({ label: 'Cao' });
  177 |     await page.locator('#task-due-date').fill(dayVN(3));
  178 |     await page.getByRole('button', { name: 'Tạo và giao việc' }).click();
  179 |     await expect(page.getByText(title).first()).toBeVisible();
  180 | 
  181 |     const tasks = await call(request, 'GET', `/api/projects/${P.id}/tasks`, { as: 'owner' });
  182 |     expect(tasks.body.data.find((t: { title: string }) => t.title === title)).toMatchObject({ priority: 'Cao', dueDate: dayVN(3) });
  183 |   });
  184 | 
  185 |   test('UI-PRJ-04 | Người xem (viewer) không thấy nút tạo công việc', async ({ page, request }) => {
  186 |     const P = await makeProject(request, { viewer: 'viewer' });
  187 |     await openAs(page, 'viewer', `projects/${P.id}`);
  188 |     await expect(page.getByRole('heading', { name: P.title })).toBeVisible();
  189 |     await expect(page.getByRole('button', { name: '+ Tạo công việc' })).toHaveCount(0);
  190 |   });
  191 | 
  192 |   test('UI-PRJ-05 | Title flag: quản lý thêm flag mới trong trang dự án', async ({ page, request }) => {
  193 |     const P = await makeProject(request);
  194 |     const name = `E2E-UI-Flag-${rand()}`;
  195 |     await openAs(page, 'owner', `projects/${P.id}`);
  196 |     const input = page.getByLabel('Tên title flag');
  197 |     await input.fill(name);
  198 |     await page.locator('form').filter({ has: input }).getByRole('button', { name: 'Thêm' }).click();
  199 |     await expect(page.getByText(name).first()).toBeVisible();
  200 | 
  201 |     const flags = await call(request, 'GET', `/api/projects/${P.id}/title-flags`, { as: 'owner' });
  202 |     expect(flags.body.data.map((f: { name: string }) => f.name)).toContain(name);
  203 |   });
  204 | 
  205 |   test('UI-PRJ-06 | Chi tiết công việc: thêm và tick checklist', async ({ page, request }) => {
  206 |     const P = await makeProject(request);
  207 |     const t = await makeTask(request, P.id, { title: `E2E-UI-Todo-${rand()}` });
  208 |     await openAs(page, 'owner', `projects/${P.id}`);
  209 |     await page.getByText(t.title).first().click();
  210 |     const dialog = page.getByRole('dialog', { name: 'Chi tiết công việc' });
  211 |     await expect(dialog).toBeVisible();
  212 |     await dialog.getByPlaceholder('Thêm công việc con...').fill('Mục A');
  213 |     await dialog.getByRole('button', { name: 'Thêm', exact: true }).click();
  214 |     await expect(dialog.getByText('Mục A')).toBeVisible();
  215 |     // Checkbox là controlled: trạng thái chỉ đổi sau khi API trả về nên dùng click() rồi chờ checked.
  216 |     await dialog.getByRole('checkbox').first().click();
  217 |     await expect(dialog.getByRole('checkbox').first()).toBeChecked();
  218 | 
  219 |     await expect
  220 |       .poll(async () => (await call(request, 'GET', `/api/tasks/${t.id}`, { as: 'owner' })).body.data.todos)
  221 |       .toEqual([expect.objectContaining({ content: 'Mục A', isDone: true })]);
  222 |   });
  223 | 
  224 |   // DEF-S-01: dự án đã lưu trữ vẫn trả permissions.canEdit = true nên modal hiện nút sửa (kết quả mong đợi: Fail).
  225 |   test('UI-PRJ-07 | Dự án đã lưu trữ: chi tiết công việc không cho sửa (chỉ xem)', async ({ page, request }) => {
  226 |     const P = await makeProject(request);
  227 |     const t = await makeTask(request, P.id, { title: `E2E-UI-Arch-${rand()}`, todos: ['A'] });
  228 |     expect((await call(request, 'POST', `/api/projects/${P.id}/archive`, { as: 'owner' })).status).toBe(200);
  229 |     await openAs(page, 'owner', `kanban/${P.id}`);
  230 |     await page.getByRole('button', { name: t.title, exact: true }).click();
  231 |     const dialog = page.getByRole('dialog', { name: 'Chi tiết công việc' });
  232 |     await expect(dialog.getByText(t.title).first()).toBeVisible();
> 233 |     await expect(dialog.getByRole('button', { name: 'Sửa công việc' })).toHaveCount(0);
      |                                                                         ^ Error: expect(locator).toHaveCount(expected) failed
  234 |     await expect(dialog.getByPlaceholder('Thêm công việc con...')).toHaveCount(0);
  235 |   });
  236 | 
  237 |   test.skip('UI-PRJ-08 | Mời thành viên bằng ô tìm kiếm người dùng trong trang thành viên dự án', () => {
  238 |     // Thủ công (Untested): chức năng đã kiểm tra ở mức API (ST-MEM-01, ST-MEM-17).
  239 |   });
  240 | });
  241 | 
  242 | // ---------------------------------------------------------------- KAN
  243 | test.describe('UI-KAN – Bảng Kanban', () => {
  244 |   const column = (page: Page, status: string) => page.getByRole('region', { name: `Cột ${status}` });
  245 | 
  246 |   test('UI-KAN-01 | Hiển thị 4 cột trạng thái', async ({ page, request }) => {
  247 |     const P = await makeProject(request);
  248 |     await openAs(page, 'owner', `kanban/${P.id}`);
  249 |     for (const status of ['Cần làm', 'Đang làm', 'Bị chặn', 'Hoàn thành']) await expect(column(page, status)).toBeVisible();
  250 |   });
  251 | 
  252 |   test("UI-KAN-02 | Kéo thả card từ 'Cần làm' sang 'Đang làm' | lưu trạng thái", async ({ page, request }) => {
  253 |     const P = await makeProject(request);
  254 |     const t = await makeTask(request, P.id, { title: `E2E-UI-Drag-${rand()}` });
  255 |     await openAs(page, 'owner', `kanban/${P.id}`);
  256 |     const card = column(page, 'Cần làm').locator('article', { hasText: t.title });
  257 |     await expect(card).toBeVisible();
  258 |     await card.dragTo(column(page, 'Đang làm'));
  259 |     await expect(column(page, 'Đang làm').locator('article', { hasText: t.title })).toBeVisible();
  260 |     await expect.poll(async () => (await call(request, 'GET', `/api/tasks/${t.id}`, { as: 'owner' })).body.data.statusCode).toBe('in_progress');
  261 |   });
  262 | 
  263 |   test('UI-KAN-03 | Nút mũi tên chuyển card sang cột kế tiếp (thao tác bàn phím/không kéo thả)', async ({ page, request }) => {
  264 |     const P = await makeProject(request);
  265 |     const t = await makeTask(request, P.id, { title: `E2E-UI-Arrow-${rand()}`, status: 'in_progress' });
  266 |     await openAs(page, 'owner', `kanban/${P.id}`);
  267 |     const card = column(page, 'Đang làm').locator('article', { hasText: t.title });
  268 |     await card.hover();
  269 |     await page.getByRole('button', { name: `Chuyển "${t.title}" sang Bị chặn` }).click();
  270 |     await expect(column(page, 'Bị chặn').locator('article', { hasText: t.title })).toBeVisible();
  271 |     await expect.poll(async () => (await call(request, 'GET', `/api/tasks/${t.id}`, { as: 'owner' })).body.data.statusCode).toBe('blocked');
  272 |   });
  273 | 
  274 |   test('UI-KAN-04 | Tìm trên bảng lọc card theo tiêu đề', async ({ page, request }) => {
  275 |     const P = await makeProject(request);
  276 |     const suffix = rand();
  277 |     const alpha = await makeTask(request, P.id, { title: `E2E-UI-Alpha-${suffix}` });
  278 |     const beta = await makeTask(request, P.id, { title: `E2E-UI-Beta-${suffix}` });
  279 |     await openAs(page, 'owner', `kanban/${P.id}`);
  280 |     await expect(page.locator('article', { hasText: beta.title })).toBeVisible();
  281 |     await page.getByLabel('Tìm công việc trên bảng').fill('Alpha');
  282 |     await expect(page.locator('article', { hasText: alpha.title })).toBeVisible();
  283 |     await expect(page.locator('article', { hasText: beta.title })).toHaveCount(0);
  284 |   });
  285 | 
  286 |   test('UI-KAN-05 | Viewer: card không kéo được (draggable=false)', async ({ page, request }) => {
  287 |     const P = await makeProject(request, { viewer: 'viewer' });
  288 |     const t = await makeTask(request, P.id, { title: `E2E-UI-View-${rand()}` });
  289 |     await openAs(page, 'viewer', `kanban/${P.id}`);
  290 |     const card = page.locator('article', { hasText: t.title });
  291 |     await expect(card).toHaveAttribute('draggable', 'false');
  292 |     await expect(page.getByRole('button', { name: new RegExp(`^Chuyển "${t.title}"`) })).toHaveCount(0);
  293 |   });
  294 | });
  295 | 
  296 | // ---------------------------------------------------------------- TSK
  297 | test.describe('UI-TSK – Trang Công việc', () => {
  298 |   test("UI-TSK-01 | Lọc theo trạng thái 'Hoàn thành'", async ({ page, request }) => {
  299 |     const P = await makeProject(request);
  300 |     const suffix = rand();
  301 |     const done = await makeTask(request, P.id, { title: `E2E-UI-Done-${suffix}`, status: 'done' });
  302 |     const open = await makeTask(request, P.id, { title: `E2E-UI-Open-${suffix}` });
  303 |     await openAs(page, 'owner', 'tasks');
  304 |     await page.getByLabel('Lọc theo dự án').selectOption({ label: P.title });
  305 |     await page.getByLabel('Lọc theo trạng thái').selectOption({ label: 'Hoàn thành' });
  306 |     await expect(page.locator('tr', { hasText: done.title })).toBeVisible();
  307 |     await expect(page.locator('tr', { hasText: open.title })).toHaveCount(0);
  308 |   });
  309 | 
  310 |   test("UI-TSK-02 | Nút 'Hoàn thành' đổi trạng thái ngay (optimistic) và lưu xuống BE", async ({ page, request }) => {
  311 |     const P = await makeProject(request);
  312 |     const t = await makeTask(request, P.id, { title: `E2E-UI-Toggle-${rand()}` });
  313 |     await openAs(page, 'owner', 'tasks');
  314 |     await page.getByLabel('Tìm công việc').fill(t.title);
  315 |     const row = page.locator('tr', { hasText: t.title });
  316 |     await row.getByRole('button', { name: 'Hoàn thành' }).click();
  317 |     await expect(row.getByRole('button', { name: 'Mở lại' })).toBeVisible({ timeout: 1000 });
  318 |     await expect.poll(async () => (await call(request, 'GET', `/api/tasks/${t.id}`, { as: 'owner' })).body.data.statusCode).toBe('done');
  319 |   });
  320 | 
  321 |   // DEF-S-07: trang Công việc hiện nút 'Hoàn thành/Mở lại' cho viewer (kết quả mong đợi: Fail).
  322 |   test("UI-TSK-03 | Viewer không được thấy nút 'Hoàn thành/Mở lại' trên việc chỉ được xem", async ({ page, request }) => {
  323 |     const P = await makeProject(request, { viewer: 'viewer' });
  324 |     const t = await makeTask(request, P.id, { title: `E2E-UI-RO-${rand()}` });
  325 |     await openAs(page, 'viewer', 'tasks');
  326 |     await page.getByLabel('Tìm công việc').fill(t.title);
  327 |     const row = page.locator('tr', { hasText: t.title });
  328 |     await expect(row).toBeVisible();
  329 |     await expect(row.getByRole('button', { name: /^(Hoàn thành|Mở lại)$/ })).toHaveCount(0);
  330 |   });
  331 | });
  332 | 
  333 | // ---------------------------------------------------------------- GEN
```