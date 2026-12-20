// F21: POST /api/projects/:id/feature-flags (slugifyKey)     – be/src/routes/featureFlags.routes.js
// F22: POST/PATCH /api/projects (readProjectInput)          – be/src/routes/projects.routes.js
// F23: PATCH/DELETE /api/admin/users/:id                     – be/src/routes/admin.routes.js
// F24: PATCH /api/tasks/:taskId/todos/:todoId                – be/src/routes/tasks.routes.js
// Ứng dụng Express thật (be/src/app.js) + supertest; Supabase giả lập bằng fakeSupabase.
jest.mock("@be/config/supabase", () => require("./helpers/supabaseMock"));

const { UUID, auth, api, signIn, makeProfile } = require("./helpers/apiHarness");

const owner = makeProfile(UUID.owner, { full_name: "Chủ dự án" });
const member = makeProfile(UUID.member, { full_name: "Thành viên" });
const viewer = makeProfile(UUID.viewer, { full_name: "Người xem" });
const admin = makeProfile(UUID.owner, { full_name: "Admin", system_role: "admin" });

beforeEach(() => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    jest.spyOn(console, "warn").mockImplementation(() => {});
});

/** Dự án dạng select rút gọn "id, archived_at, owner_id" + vai trò của user hiện tại. */
const projectAccessHandlers = (role, project = {}) => ({
    "projects.select": { data: { id: UUID.project, archived_at: null, owner_id: UUID.owner, ...project } },
    "project_members.select": { data: role ? { role } : null },
});

// ---------------------------------------------------------------- F21
describe("F21 – POST /api/projects/:id/feature-flags (slugifyKey)", () => {
    const url = `/api/projects/${UUID.project}/feature-flags`;
    /** insert trả lại đúng dòng được chèn (kèm id) để kiểm tra key / enabled. */
    const echoInsert = (q) => ({ data: { id: UUID.flag, created_at: "2026-12-18T00:00:00Z", updated_at: "2026-12-18T00:00:00Z", ...q.payload } });

    function asOwner(insertHandler = echoInsert) {
        return signIn(owner, { ...projectAccessHandlers("owner"), "project_feature_flags.insert": insertHandler });
    }

    test('F21-UTCID01 | N | name = "Giao diện mới (Beta)" | 201, key = "giao-dien-moi-beta"', async () => {
        asOwner();
        const res = await api().post(url).set(auth).send({ name: "Giao diện mới (Beta)" });
        expect(res.status).toBe(201);
        expect(res.body.data.key).toBe("giao-dien-moi-beta");
    });
    test('F21-UTCID02 | N | name = "Đăng nhập Đa Bước" (chữ đ/Đ) | 201, key = "dang-nhap-da-buoc"', async () => {
        asOwner();
        const res = await api().post(url).set(auth).send({ name: "Đăng nhập Đa Bước" });
        expect(res.status).toBe(201);
        expect(res.body.data.key).toBe("dang-nhap-da-buoc");
    });
    test('F21-UTCID03 | A | name = "!!!" (không có chữ/số) | 201, key = "flag"', async () => {
        asOwner();
        const res = await api().post(url).set(auth).send({ name: "!!!" });
        expect(res.status).toBe(201);
        expect(res.body.data.key).toBe("flag");
    });
    test('F21-UTCID04 | N | key tự sinh bị trùng 1 lần | thử lại, 201 với key "beta-2"', async () => {
        const db = asOwner([{ data: null, error: { code: "23505", message: "duplicate key" } }, echoInsert]);
        const res = await api().post(url).set(auth).send({ name: "Beta" });
        expect(res.status).toBe(201);
        expect(res.body.data.key).toBe("beta-2");
        expect(db.queries("project_feature_flags", "insert").map((q) => q.payload.key)).toEqual(["beta", "beta-2"]);
    });
    test("F21-UTCID05 | A | key truyền tay bị trùng | 409 CONFLICT, không thử lại", async () => {
        const db = asOwner({ data: null, error: { code: "23505", message: "duplicate key" } });
        const res = await api().post(url).set(auth).send({ name: "Beta", key: "beta" });
        expect(res.status).toBe(409);
        expect(res.body.error.code).toBe("CONFLICT");
        expect(db.queries("project_feature_flags", "insert")).toHaveLength(1);
    });
    test('F21-UTCID06 | A | key truyền tay = "Bad Key" (có khoảng trắng) | 400 field key', async () => {
        asOwner();
        const res = await api().post(url).set(auth).send({ name: "Beta", key: "Bad Key" });
        expect(res.status).toBe(400);
        expect(res.body.error.details.field).toBe("key");
    });
    test("F21-UTCID07 | A | user là member (không có quyền quản lý) | 403", async () => {
        signIn(member, { ...projectAccessHandlers("member"), "project_feature_flags.insert": echoInsert });
        const res = await api().post(url).set(auth).send({ name: "Beta" });
        expect(res.status).toBe(403);
    });
    test("F21-UTCID08 | A | thiếu name | 400 field name", async () => {
        asOwner();
        const res = await api().post(url).set(auth).send({ description: "x" });
        expect(res.status).toBe(400);
        expect(res.body.error.details.field).toBe("name");
    });
    test("F21-UTCID09 | B | name dài 200 ký tự | 201, key dài tối đa 90 ký tự", async () => {
        asOwner();
        const res = await api().post(url).set(auth).send({ name: "Tính năng ".repeat(20).slice(0, 200) });
        expect(res.status).toBe(201);
        expect(res.body.data.key.length).toBeLessThanOrEqual(90);
        expect(res.body.data.key).toMatch(/^[a-z0-9][a-z0-9_.-]*[a-z0-9]$/);
    });
    test('F21-UTCID10 | A | enabled = "yes" (không phải boolean) | 400 field enabled', async () => {
        asOwner();
        const res = await api().post(url).set(auth).send({ name: "Beta", enabled: "yes" });
        expect(res.status).toBe(400);
        expect(res.body.error.details.field).toBe("enabled");
    });
    test("F21-UTCID11 | N | không truyền enabled | flag tạo ra ở trạng thái tắt (enabled = false)", async () => {
        const db = asOwner();
        const res = await api().post(url).set(auth).send({ name: "Beta" });
        expect(res.status).toBe(201);
        expect(res.body.data.enabled).toBe(false);
        expect(db.queries("project_feature_flags", "insert")[0].payload.enabled).toBe(false);
    });
});

// ---------------------------------------------------------------- F22
describe("F22 – POST/PATCH /api/projects (readProjectInput)", () => {
    const fullProject = (overrides = {}) => ({
        id: UUID.project,
        name: "Website",
        description: "",
        owner_id: UUID.owner,
        start_date: null,
        end_date: null,
        archived_at: null,
        created_at: "2026-12-01T00:00:00Z",
        updated_at: "2026-12-01T00:00:00Z",
        project_members: [
            { user_id: UUID.owner, role: "owner", created_at: "2026-12-01T00:00:00Z", profile: { id: UUID.owner, email: owner.email, full_name: owner.full_name } },
            { user_id: UUID.member, role: "member", created_at: "2026-12-01T00:00:00Z", profile: { id: UUID.member, email: member.email, full_name: member.full_name } },
        ],
        ...overrides,
    });
    const handlers = (project = fullProject()) => ({
        "projects.insert": { data: { id: UUID.project } },
        "projects.update": { data: null },
        "projects.select": { data: project },
        "tasks.select": { data: [] },
    });

    test('F22-UTCID01 | N | POST title "  Website  ", startDate 2026-12-01, endDate 2026-12-31 | 201, insert name "Website", owner_id = user', async () => {
        const db = signIn(owner, handlers());
        const res = await api().post("/api/projects").set(auth).send({ title: "  Website  ", startDate: "2026-12-01", endDate: "2026-12-31" });
        expect(res.status).toBe(201);
        const [insert] = db.queries("projects", "insert");
        expect(insert.payload).toMatchObject({ name: "Website", owner_id: UUID.owner, start_date: "2026-12-01", end_date: "2026-12-31" });
    });
    test('F22-UTCID02 | A | POST title = "" | 400 field title', async () => {
        signIn(owner, handlers());
        const res = await api().post("/api/projects").set(auth).send({ title: "" });
        expect(res.status).toBe(400);
        expect(res.body.error.details.field).toBe("title");
    });
    test("F22-UTCID03 | A | POST endDate (2026-12-01) < startDate (2026-12-31) | 400 field endDate", async () => {
        signIn(owner, handlers());
        const res = await api().post("/api/projects").set(auth).send({ title: "A", startDate: "2026-12-31", endDate: "2026-12-01" });
        expect(res.status).toBe(400);
        expect(res.body.error.details.field).toBe("endDate");
    });
    test("F22-UTCID04 | B | POST endDate = startDate | 201", async () => {
        signIn(owner, handlers());
        const res = await api().post("/api/projects").set(auth).send({ title: "A", startDate: "2026-12-20", endDate: "2026-12-20" });
        expect(res.status).toBe(201);
    });
    test('F22-UTCID05 | A | POST startDate = "2026-02-30" | 400 field startDate', async () => {
        signIn(owner, handlers());
        const res = await api().post("/api/projects").set(auth).send({ title: "A", startDate: "2026-02-30" });
        expect(res.status).toBe(400);
        expect(res.body.error.details.field).toBe("startDate");
    });
    test('F22-UTCID06 | A | POST members = "abc" (không phải mảng) | 400 field members', async () => {
        const db = signIn(owner, handlers());
        const res = await api().post("/api/projects").set(auth).send({ title: "A", members: "abc" });
        expect(res.status).toBe(400);
        expect(res.body.error.details.field).toBe("members");
        expect(db.queries("projects", "insert")).toHaveLength(0);
    });
    test("F22-UTCID07 | A | PATCH chỉ endDate 2026-12-05 < start_date đang có 2026-12-10 | 400 field endDate", async () => {
        signIn(owner, handlers(fullProject({ start_date: "2026-12-10" })));
        const res = await api().patch(`/api/projects/${UUID.project}`).set(auth).send({ endDate: "2026-12-05" });
        expect(res.status).toBe(400);
        expect(res.body.error.details.field).toBe("endDate");
    });
    test("F22-UTCID08 | N | PATCH {archived: true} | 200, update archived_at có giá trị", async () => {
        const db = signIn(owner, handlers());
        const res = await api().patch(`/api/projects/${UUID.project}`).set(auth).send({ archived: true });
        expect(res.status).toBe(200);
        const [update] = db.queries("projects", "update");
        expect(typeof update.payload.archived_at).toBe("string");
    });
    test('F22-UTCID09 | A | PATCH body rỗng {} | 400 "Không có thông tin nào để cập nhật."', async () => {
        signIn(owner, handlers());
        const res = await api().patch(`/api/projects/${UUID.project}`).set(auth).send({});
        expect(res.status).toBe(400);
        expect(res.body.error.message).toBe("Không có thông tin nào để cập nhật.");
    });
    test("F22-UTCID10 | A | PATCH bởi member | 403", async () => {
        const db = signIn(member, handlers());
        const res = await api().patch(`/api/projects/${UUID.project}`).set(auth).send({ title: "Hack" });
        expect(res.status).toBe(403);
        expect(db.queries("projects", "update")).toHaveLength(0);
    });
    test("F22-UTCID11 | N | PATCH {startDate: null} (xóa ngày bắt đầu) | 200, update start_date = null", async () => {
        const db = signIn(owner, handlers(fullProject({ start_date: "2026-12-10", end_date: "2026-12-31" })));
        const res = await api().patch(`/api/projects/${UUID.project}`).set(auth).send({ startDate: null });
        expect(res.status).toBe(200);
        const [update] = db.queries("projects", "update");
        expect(update.payload).toHaveProperty("start_date", null);
    });
});

// ---------------------------------------------------------------- F23
describe("F23 – PATCH/DELETE /api/admin/users/:id", () => {
    const target = makeProfile(UUID.other, { full_name: "Nạn nhân", account_status: "active" });
    /** profiles.update trả lại profile sau khi áp dụng thay đổi. */
    const handlers = (current = target) => ({
        "profiles.select": { data: current },
        "profiles.update": (q) => ({ data: { ...(q.filter("eq", "id") === admin.id ? admin : current), ...q.payload } }),
    });

    test('F23-UTCID01 | A | admin tự hạ quyền {role: "user"} | 403', async () => {
        const db = signIn(admin, handlers());
        const res = await api().patch(`/api/admin/users/${admin.id}`).set(auth).send({ role: "user" });
        expect(res.status).toBe(403);
        expect(db.queries("profiles", "update")).toHaveLength(0);
    });
    test('F23-UTCID02 | A | admin tự khóa {status: "banned"} | 403', async () => {
        signIn(admin, handlers());
        const res = await api().patch(`/api/admin/users/${admin.id}`).set(auth).send({ status: "banned" });
        expect(res.status).toBe(403);
    });
    test('F23-UTCID03 | N | admin tự đổi tên {fullName: "Admin mới"} | 200', async () => {
        signIn(admin, handlers());
        const res = await api().patch(`/api/admin/users/${admin.id}`).set(auth).send({ fullName: "Admin mới" });
        expect(res.status).toBe(200);
        expect(res.body.data.fullName).toBe("Admin mới");
    });
    test('F23-UTCID04 | N | khóa người khác {status: "Đã khóa"} | 200, account_status banned, banned_at có giá trị', async () => {
        const db = signIn(admin, handlers());
        const res = await api().patch(`/api/admin/users/${UUID.other}`).set(auth).send({ status: "Đã khóa" });
        expect(res.status).toBe(200);
        const [update] = db.queries("profiles", "update");
        expect(update.payload.account_status).toBe("banned");
        expect(typeof update.payload.banned_at).toBe("string");
    });
    test('F23-UTCID05 | N | mở khóa {status: "active"} | 200, banned_at = null', async () => {
        const db = signIn(admin, handlers({ ...target, account_status: "banned", banned_at: "2026-12-10T00:00:00Z" }));
        const res = await api().patch(`/api/admin/users/${UUID.other}`).set(auth).send({ status: "active" });
        expect(res.status).toBe(200);
        const [update] = db.queries("profiles", "update");
        expect(update.payload.account_status).toBe("active");
        expect(update.payload.banned_at).toBeNull();
    });
    test("F23-UTCID06 | A | body rỗng | 400", async () => {
        signIn(admin, handlers());
        const res = await api().patch(`/api/admin/users/${UUID.other}`).set(auth).send({});
        expect(res.status).toBe(400);
    });
    test('F23-UTCID07 | A | id = "abc" (không phải uuid) | 400', async () => {
        signIn(admin, handlers());
        const res = await api().patch("/api/admin/users/abc").set(auth).send({ fullName: "X" });
        expect(res.status).toBe(400);
    });
    test('F23-UTCID08 | A | role = "superadmin" | 400 field role', async () => {
        signIn(admin, handlers());
        const res = await api().patch(`/api/admin/users/${UUID.other}`).set(auth).send({ role: "superadmin" });
        expect(res.status).toBe(400);
        expect(res.body.error.details.field).toBe("role");
    });
    test("F23-UTCID09 | A | DELETE chính mình | 403", async () => {
        const db = signIn(admin, handlers());
        const res = await api().delete(`/api/admin/users/${admin.id}`).set(auth);
        expect(res.status).toBe(403);
        expect(db.queries("profiles", "update")).toHaveLength(0);
    });
    test("F23-UTCID10 | A | user thường gọi API admin | 403", async () => {
        signIn(member, handlers());
        const res = await api().patch(`/api/admin/users/${UUID.other}`).set(auth).send({ status: "banned" });
        expect(res.status).toBe(403);
    });
});

// ---------------------------------------------------------------- F24
describe("F24 – PATCH /api/tasks/:taskId/todos/:todoId", () => {
    const url = (todoId = UUID.todo) => `/api/tasks/${UUID.task}/todos/${todoId}`;
    const task = {
        id: UUID.task,
        project_id: UUID.project,
        title: "Task",
        created_by: UUID.owner,
        task_assignees: [],
        task_todos: [{ id: UUID.todo, content: "Mục 1", is_done: false, position: 0 }],
    };
    const handlers = (role) => ({
        "tasks.select": { data: task },
        ...projectAccessHandlers(role),
        "task_todos.update": (q) => ({ data: { id: UUID.todo, content: "Mục 1", is_done: false, position: 0, ...q.payload } }),
    });
    const asMember = () => signIn(member, handlers("member"));

    test("F24-UTCID01 | N | {isDone: true} | 200, data.isDone = true", async () => {
        asMember();
        const res = await api().patch(url()).set(auth).send({ isDone: true });
        expect(res.status).toBe(200);
        expect(res.body.data.isDone).toBe(true);
    });
    test("F24-UTCID02 | A | todoId không thuộc task | 404", async () => {
        asMember();
        const res = await api().patch(url("eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee")).set(auth).send({ isDone: true });
        expect(res.status).toBe(404);
    });
    test("F24-UTCID03 | A | position = -1 | 400", async () => {
        asMember();
        expect((await api().patch(url()).set(auth).send({ position: -1 })).status).toBe(400);
    });
    test("F24-UTCID04 | A | position = 1.5 | 400", async () => {
        asMember();
        expect((await api().patch(url()).set(auth).send({ position: 1.5 })).status).toBe(400);
    });
    test("F24-UTCID05 | B | position = 0 | 200", async () => {
        asMember();
        const res = await api().patch(url()).set(auth).send({ position: 0 });
        expect(res.status).toBe(200);
        expect(res.body.data.position).toBe(0);
    });
    test('F24-UTCID06 | A | content = "" | 400 field content', async () => {
        asMember();
        const res = await api().patch(url()).set(auth).send({ content: "" });
        expect(res.status).toBe(400);
        expect(res.body.error.details.field).toBe("content");
    });
    test("F24-UTCID07 | A | body rỗng | 400", async () => {
        asMember();
        expect((await api().patch(url()).set(auth).send({})).status).toBe(400);
    });
    test("F24-UTCID08 | A | user là viewer | 403", async () => {
        const db = signIn(viewer, handlers("viewer"));
        const res = await api().patch(url()).set(auth).send({ isDone: true });
        expect(res.status).toBe(403);
        expect(db.queries("task_todos", "update")).toHaveLength(0);
    });
    test('F24-UTCID09 | A | isDone = "true" (chuỗi) | 400 field isDone', async () => {
        asMember();
        const res = await api().patch(url()).set(auth).send({ isDone: "true" });
        expect(res.status).toBe(400);
        expect(res.body.error.details.field).toBe("isDone");
    });
    test("F24-UTCID10 | B | content dài 500 ký tự | 200", async () => {
        asMember();
        const res = await api().patch(url()).set(auth).send({ content: "c".repeat(500) });
        expect(res.status).toBe(200);
        expect(res.body.data.content).toHaveLength(500);
    });
    test("F24-UTCID11 | B | content dài 501 ký tự | 400", async () => {
        asMember();
        expect((await api().patch(url()).set(auth).send({ content: "c".repeat(501) })).status).toBe(400);
    });
});
