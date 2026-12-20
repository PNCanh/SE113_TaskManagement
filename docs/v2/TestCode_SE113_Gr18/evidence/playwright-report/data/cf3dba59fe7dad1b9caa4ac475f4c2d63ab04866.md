# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: api\04-flag-notify-search-admin.spec.ts >> ADM – Quản trị người dùng >> ST-ADM-08 | Khóa tài khoản: token cũ bị từ chối; đăng nhập lại | 403 'Tài khoản đã bị khóa.'
- Location: e2e\tests\api\04-flag-notify-search-admin.spec.ts:357:3

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: 403
Received: 401
```

# Test source

```ts
  264 | test.describe('SRCH – Tìm kiếm toàn cục', () => {
  265 |   test('ST-SRCH-01 | Tìm theo tên dự án và tên công việc trong dự án mình tham gia', async ({ request }) => {
  266 |     const P = await makeProject(request, { member: 'member' });
  267 |     const task = await makeTask(request, P.id, { title: `${P.title} việc` });
  268 |     const res = await call(request, 'GET', `/api/search?q=${encodeURIComponent(P.title)}`, { as: 'member' });
  269 |     expect(res.status).toBe(200);
  270 |     expect(res.body.data.projects.map((p: { id: string }) => p.id)).toContain(P.id);
  271 |     expect(res.body.data.tasks.map((t: { id: string }) => t.id)).toContain(task.id);
  272 |   });
  273 | 
  274 |   test('ST-SRCH-02 | Không thấy dự án/công việc của dự án mình không tham gia', async ({ request }) => {
  275 |     const P = await makeProject(request);
  276 |     await makeTask(request, P.id, { title: `${P.title} việc` });
  277 |     const res = await call(request, 'GET', `/api/search?q=${encodeURIComponent(P.title)}`, { as: 'outsider' });
  278 |     expect(res.status).toBe(200);
  279 |     expect(res.body.data.projects).toEqual([]);
  280 |     expect(res.body.data.tasks).toEqual([]);
  281 |   });
  282 | 
  283 |   test('ST-SRCH-03 | Tìm người dùng theo email', async ({ request }) => {
  284 |     const res = await call(request, 'GET', `/api/search?q=${encodeURIComponent(user('member').email)}`, { as: 'owner' });
  285 |     expect(res.status).toBe(200);
  286 |     expect(res.body.data.users.map((u: { id: string }) => u.id)).toContain(user('member').id);
  287 |   });
  288 | 
  289 |   test('ST-SRCH-04 | Từ khóa 1 ký tự | kết quả rỗng; limit tối đa 10', async ({ request }) => {
  290 |     const short = await call(request, 'GET', '/api/search?q=a', { as: 'member' });
  291 |     expect(short.status).toBe(200);
  292 |     expect(short.body.data).toEqual({ projects: [], tasks: [], users: [] });
  293 |     const big = await call(request, 'GET', '/api/search?q=e2e&limit=50', { as: 'owner' });
  294 |     expect(big.status).toBe(200);
  295 |     for (const group of ['projects', 'tasks', 'users']) expect(big.body.data[group].length, group).toBeLessThanOrEqual(10);
  296 |   });
  297 | 
  298 |   test("ST-SRCH-05 | Từ khóa chứa ký tự đặc biệt PostgREST (',', '(', ')') không gây lỗi 500", async ({ request }) => {
  299 |     const res = await call(request, 'GET', `/api/search?q=${encodeURIComponent('a,b)(c')}`, { as: 'owner' });
  300 |     expect(res.status).toBe(200);
  301 |     expect(res.body.data).toHaveProperty('users');
  302 |   });
  303 | });
  304 | 
  305 | // ---------------------------------------------------------------- ADM
  306 | // Không dùng serial: ST-ADM-08 là ca Fail có chủ đích (DEF-S-09), các ca sau vẫn phải chạy (workers = 1 nên vẫn đúng thứ tự).
  307 | test.describe('ADM – Quản trị người dùng', () => {
  308 |   const login = (request: Req, email: string) => call(request, 'POST', '/api/auth/login', { body: { email, password: PASSWORD } });
  309 | 
  310 |   test('ST-ADM-01 | User thường gọi API quản trị | 403', async ({ request }) => {
  311 |     expect((await call(request, 'GET', '/api/admin/users', { as: 'member' })).status).toBe(403);
  312 |   });
  313 | 
  314 |   test('ST-ADM-02 | Admin xem danh sách, lọc theo từ khóa', async ({ request }) => {
  315 |     const res = await call(request, 'GET', `/api/admin/users?q=${encodeURIComponent(user('member').email)}`, { as: 'admin' });
  316 |     expect(res.status).toBe(200);
  317 |     expect(res.body.data.map((u: { id: string }) => u.id)).toEqual([user('member').id]);
  318 |     expect(res.body.meta.total).toBe(1);
  319 |   });
  320 | 
  321 |   test('ST-ADM-03 | Admin xem chi tiết 1 user; id không hợp lệ | 400', async ({ request }) => {
  322 |     const res = await call(request, 'GET', `/api/admin/users/${user('member').id}`, { as: 'admin' });
  323 |     expect(res.status).toBe(200);
  324 |     expect(res.body.data).toMatchObject({ id: user('member').id, email: user('member').email, roleCode: 'user' });
  325 |     expect((await call(request, 'GET', '/api/admin/users/abc', { as: 'admin' })).status).toBe(400);
  326 |   });
  327 | 
  328 |   test('ST-ADM-04 | Admin tạo tài khoản trùng email | 409', async ({ request }) => {
  329 |     const res = await call(request, 'POST', '/api/admin/users', { as: 'admin', body: { fullName: 'Dup', email: user('member').email, password: PASSWORD } });
  330 |     expect(res.status).toBe(409);
  331 |   });
  332 | 
  333 |   test('ST-ADM-05 | Admin tạo tài khoản dữ liệu sai (email sai, mật khẩu 7 ký tự) | 400', async ({ request }) => {
  334 |     expect((await call(request, 'POST', '/api/admin/users', { as: 'admin', body: { fullName: 'X', email: 'sai' } })).status).toBe(400);
  335 |     const res = await call(request, 'POST', '/api/admin/users', {
  336 |       as: 'admin',
  337 |       body: { fullName: 'X', email: `tf.e2e.x.${runId()}@taskflow.local`, password: 'Ab@1234' },
  338 |     });
  339 |     expect(res.status).toBe(400);
  340 |   });
  341 | 
  342 |   test('ST-ADM-06 | Admin tạo tài khoản vai trò Admin | user mới có roleCode=admin', async ({ request }) => {
  343 |     const email = `tf.e2e.newadmin.${runId()}@taskflow.local`;
  344 |     const res = await call(request, 'POST', '/api/admin/users', { as: 'admin', body: { fullName: 'E2E New Admin', email, role: 'Admin', password: PASSWORD } });
  345 |     expect(res.status, JSON.stringify(res.body)).toBe(201);
  346 |     expect(res.body.data).toMatchObject({ email, roleCode: 'admin' });
  347 |   });
  348 | 
  349 |   test('ST-ADM-07 | Admin tự hạ quyền / tự khóa / tự xóa mình | 403', async ({ request }) => {
  350 |     const self = `/api/admin/users/${user('admin').id}`;
  351 |     expect((await call(request, 'PATCH', self, { as: 'admin', body: { role: 'user' } })).status).toBe(403);
  352 |     expect((await call(request, 'PATCH', self, { as: 'admin', body: { status: 'banned' } })).status).toBe(403);
  353 |     expect((await call(request, 'DELETE', self, { as: 'admin' })).status).toBe(403);
  354 |   });
  355 | 
  356 |   // DEF-S-09: Supabase thu hồi phiên/từ chối đăng nhập trước khi BE kiểm tra trạng thái (token cũ → 401) nên không trả 403 'Tài khoản đã bị khóa.' (kết quả mong đợi: Fail).
  357 |   test("ST-ADM-08 | Khóa tài khoản: token cũ bị từ chối; đăng nhập lại | 403 'Tài khoản đã bị khóa.'", async ({ request }) => {
  358 |     const v = user('victim');
  359 |     const ban = await call(request, 'PATCH', `/api/admin/users/${v.id}`, { as: 'admin', body: { status: 'banned', statusReason: 'E2E' } });
  360 |     expect(ban.status).toBe(200);
  361 |     expect(ban.body.data).toMatchObject({ statusCode: 'banned', statusReason: 'E2E' });
  362 | 
  363 |     const me = await call(request, 'GET', '/api/me', { token: v.accessToken });
> 364 |     expect(me.status).toBe(403);
      |                       ^ Error: expect(received).toBe(expected) // Object.is equality
  365 | 
  366 |     const res = await login(request, v.email);
  367 |     expect(res.status).toBe(403);
  368 |     expect(res.body.error.message).toBe('Tài khoản đã bị khóa.');
  369 |   });
  370 | 
  371 |   test('ST-ADM-09 | Mở khóa tài khoản | đăng nhập lại được', async ({ request }) => {
  372 |     const v = user('victim');
  373 |     const res = await call(request, 'PATCH', `/api/admin/users/${v.id}`, { as: 'admin', body: { status: 'active' } });
  374 |     expect(res.status).toBe(200);
  375 |     expect(res.body.data.statusCode).toBe('active');
  376 |     const again = await login(request, v.email);
  377 |     expect(again.status, JSON.stringify(again.body)).toBe(200);
  378 |   });
  379 | 
  380 |   test('ST-ADM-10 | Xóa mềm tài khoản | status deleted, không thể đăng nhập; lọc status=deleted thấy user', async ({ request }) => {
  381 |     const v = user('victim');
  382 |     const del = await call(request, 'DELETE', `/api/admin/users/${v.id}`, { as: 'admin' });
  383 |     expect(del.status).toBe(200);
  384 |     expect(del.body.data.statusCode).toBe('deleted');
  385 |     expect((await login(request, v.email)).status).not.toBe(200);
  386 |     const found = await call(request, 'GET', `/api/admin/users?status=deleted&q=${encodeURIComponent(v.email)}`, { as: 'admin' });
  387 |     expect(found.body.data.map((u: { id: string }) => u.id)).toContain(v.id);
  388 |     const active = await call(request, 'GET', `/api/admin/users?q=${encodeURIComponent(v.email)}`, { as: 'admin' });
  389 |     expect(active.body.data.map((u: { id: string }) => u.id)).not.toContain(v.id);
  390 |   });
  391 | 
  392 |   test('ST-ADM-11 | Tài khoản bị xóa không được thêm vào dự án | 404', async ({ request }) => {
  393 |     const P = await makeProject(request);
  394 |     const res = await call(request, 'POST', `/api/projects/${P.id}/members`, { as: 'owner', body: { userId: user('victim').id } });
  395 |     expect(res.status).toBe(404);
  396 |   });
  397 | 
  398 |   test('ST-ADM-12 | Cập nhật không có trường nào | 400; giá trị status không hợp lệ → 400', async ({ request }) => {
  399 |     const target = `/api/admin/users/${user('member').id}`;
  400 |     expect((await call(request, 'PATCH', target, { as: 'admin', body: {} })).status).toBe(400);
  401 |     expect((await call(request, 'PATCH', target, { as: 'admin', body: { status: 'xyz' } })).status).toBe(400);
  402 |   });
  403 | });
  404 | 
  405 | // ---------------------------------------------------------------- SEC
  406 | test.describe('SEC – Bảo mật / kiểm soát truy cập', () => {
  407 |   test('ST-SEC-01 | Gọi thẳng Supabase REST bằng token user không đọc được dữ liệu dự án người khác (RLS)', async ({ request }) => {
  408 |     const P = await makeProject(request);
  409 |     await makeTask(request, P.id);
  410 |     expect((await call(request, 'GET', `/api/projects/${P.id}/tasks`, { as: 'outsider' })).status).toBe(404);
  411 | 
  412 |     expect(SUPABASE_URL, 'Thiếu SUPABASE_URL trong .env').toBeTruthy();
  413 |     expect(SUPABASE_PUBLISHABLE_KEY, 'Thiếu SUPABASE_PUBLISHABLE_KEY trong .env').toBeTruthy();
  414 |     const headers = { apikey: SUPABASE_PUBLISHABLE_KEY!, Authorization: `Bearer ${user('outsider').accessToken}` };
  415 |     for (const path of [`projects?id=eq.${P.id}&select=id`, `tasks?project_id=eq.${P.id}&select=id`]) {
  416 |       const res = await request.get(`${SUPABASE_URL}/rest/v1/${path}`, { headers, failOnStatusCode: false });
  417 |       expect(res.status(), path).toBe(200);
  418 |       expect(await res.json(), path).toEqual([]);
  419 |     }
  420 |   });
  421 | 
  422 |   test('ST-SEC-02 | CORS chỉ cho phép origin đã khai báo', async ({ request }) => {
  423 |     const allowed = await call(request, 'GET', '/health', { headers: { Origin: FE_URL } });
  424 |     expect(allowed.headers['access-control-allow-origin']).toBe(FE_URL);
  425 |     const evil = await call(request, 'GET', '/health', { headers: { Origin: 'http://evil.example.com' } });
  426 |     expect(evil.headers['access-control-allow-origin']).toBeUndefined();
  427 |   });
  428 | 
  429 |   test('ST-SEC-03 | Callback OAuth không mở chuyển hướng tới domain lạ (open redirect)', async ({ request }) => {
  430 |     const res = await call(request, 'GET', '/api/auth/callback?flow=khong-ton-tai&code=x&redirectTo=http://evil.example.com', { maxRedirects: 0 });
  431 |     expect([302, 303, 307]).toContain(res.status);
  432 |     expect(res.headers.location.startsWith(`${FE_URL}/`)).toBe(true);
  433 |     expect(res.headers.location).not.toContain('evil.example.com');
  434 |   });
  435 | 
  436 |   test('ST-SEC-04 | Đường dẫn API không tồn tại | 404 JSON', async ({ request }) => {
  437 |     const res = await call(request, 'GET', '/api/khong-ton-tai', { as: 'member' });
  438 |     expect(res.status).toBe(404);
  439 |     expect(res.headers['content-type']).toContain('application/json');
  440 |     expect(res.body.error.message).toBeTruthy();
  441 |   });
  442 | 
  443 |   // DEF-S-05: body vượt giới hạn 1MB bị errorHandler trả 500 thay vì 413 (kết quả mong đợi: Fail).
  444 |   test('ST-SEC-05 | Body JSON > 1MB | 413 (không phải 500)', async ({ request }) => {
  445 |     const res = await call(request, 'PATCH', '/api/me', { as: 'member', body: { fullName: 'x'.repeat(1_100_000) } });
  446 |     expect(res.status).toBe(413);
  447 |   });
  448 | 
  449 |   test('ST-SEC-06 | Viewer gọi trực tiếp API xóa công việc | 403 (UI ẩn nút không đủ, BE phải chặn)', async ({ request }) => {
  450 |     const P = await makeProject(request, { viewer: 'viewer' });
  451 |     const task = await makeTask(request, P.id);
  452 |     expect((await call(request, 'DELETE', `/api/tasks/${task.id}`, { as: 'viewer' })).status).toBe(403);
  453 |     expect((await call(request, 'GET', `/api/tasks/${task.id}`, { as: 'owner' })).status).toBe(200);
  454 |   });
  455 | 
  456 |   test('ST-SEC-07 | Dữ liệu đầu vào chứa HTML/script được lưu nguyên văn (FE render dạng text)', async ({ request }) => {
  457 |     const P = await makeProject(request);
  458 |     const title = '<img src=x onerror=alert(1)>';
  459 |     const task = await makeTask(request, P.id, { title });
  460 |     expect(task.title).toBe(title);
  461 |     expect((await call(request, 'GET', `/api/tasks/${task.id}`, { as: 'owner' })).body.data.title).toBe(title);
  462 |   });
  463 | });
  464 | 
```