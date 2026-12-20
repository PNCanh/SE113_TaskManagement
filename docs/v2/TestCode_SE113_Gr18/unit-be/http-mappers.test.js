// F09: be/src/utils/http.js – fromSupabase
// F10–F12: be/src/utils/mappers.js – toProject, toTask, toNotification / relativeTime
const { HttpError, conflict, fromSupabase } = require("@be/utils/http");
const { toProject, toTask, toNotification } = require("@be/utils/mappers");

describe("F09 – fromSupabase(error, fallbackMessage)", () => {
    test("F09-UTCID01 | N | error = null | return null", () => expect(fromSupabase(null)).toBeNull());

    test("F09-UTCID02 | N | error là HttpError(409) | return chính lỗi đó", () => {
        const error = conflict("Trùng");
        expect(fromSupabase(error)).toBe(error);
    });

    test.each([
        ['F09-UTCID03 | N | code = "PGRST116" | HttpError 404', "PGRST116", 404, undefined],
        ['F09-UTCID04 | N | code = "42501" (RLS) | HttpError 403', "42501", 403, undefined],
        ['F09-UTCID05 | N | code = "PGRST301" | HttpError 403', "PGRST301", 403, undefined],
        ['F09-UTCID06 | N | code = "23505" (unique) | HttpError 409 "Dữ liệu đã tồn tại."', "23505", 409, "Dữ liệu đã tồn tại."],
        ['F09-UTCID07 | N | code = "23503" (khóa ngoại) | HttpError 400', "23503", 400, undefined],
        ['F09-UTCID08 | N | code = "23514" (check) | HttpError 400 "Dữ liệu không hợp lệ."', "23514", 400, "Dữ liệu không hợp lệ."],
        ['F09-UTCID09 | N | code = "22P02" (sai kiểu enum/uuid) | HttpError 400', "22P02", 400, undefined],
    ])("%s", (_title, code, status, message) => {
        const result = fromSupabase({ code, message: "pg error" });
        expect(result).toBeInstanceOf(HttpError);
        expect(result.status).toBe(status);
        if (message) expect(result.message).toBe(message);
    });

    test('F09-UTCID10 | N | code = "22007" / "22008" (sai ngày giờ) | HttpError 400', () => {
        expect(fromSupabase({ code: "22007" }).status).toBe(400);
        expect(fromSupabase({ code: "22008" }).status).toBe(400);
    });

    test('F09-UTCID11 | A | code = "XX000", fallback = "Lỗi X" | HttpError 500 DATABASE_ERROR "Lỗi X", giữ cause', () => {
        const pgError = { code: "XX000", message: "internal" };
        const result = fromSupabase(pgError, "Lỗi X");
        expect(result.status).toBe(500);
        expect(result.code).toBe("DATABASE_ERROR");
        expect(result.message).toBe("Lỗi X");
        expect(result.cause).toBe(pgError);
    });
});

describe("F10 – toProject(row, {userId, taskStats})", () => {
    const member = (userId, role, fullName) => ({
        user_id: userId,
        role,
        created_at: "2026-12-01T00:00:00Z",
        profile: { id: userId, email: `${userId}@mail.test`, full_name: fullName, avatar_url: null },
    });
    const row = (overrides = {}) => ({
        id: "p1",
        name: "Website",
        description: "",
        owner_id: "u1",
        start_date: null,
        end_date: null,
        archived_at: null,
        created_at: "2026-12-01T00:00:00Z",
        updated_at: "2026-12-01T00:00:00Z",
        project_members: [member("u1", "owner", "Chủ A"), member("u2", "admin", "Quản lý B")],
        ...overrides,
    });

    test('F10-UTCID01 | N | taskStats = {total 4, done 1} | progress 25, tasksCount "1/4 công việc"', () => {
        const project = toProject(row(), { userId: "u1", taskStats: { total: 4, done: 1 } });
        expect(project.progress).toBe(25);
        expect(project.tasksCount).toBe("1/4 công việc");
    });
    test("F10-UTCID02 | B | không truyền taskStats | totalTasks 0, progress 0", () => {
        const project = toProject(row(), { userId: "u1" });
        expect(project.totalTasks).toBe(0);
        expect(project.progress).toBe(0);
    });
    test("F10-UTCID03 | B | taskStats = {total 3, done 2} | progress 67 (làm tròn)", () => {
        expect(toProject(row(), { taskStats: { total: 3, done: 2 } }).progress).toBe(67);
    });
    test("F10-UTCID04 | B | taskStats = {total 0, done 0} | progress 0 (không NaN)", () => {
        expect(toProject(row(), { taskStats: { total: 0, done: 0 } }).progress).toBe(0);
    });
    test('F10-UTCID05 | N | userId = "u2" (quản lý) | myRole "admin"', () => {
        expect(toProject(row(), { userId: "u2" }).myRole).toBe("admin");
    });
    test('F10-UTCID06 | A | userId = "u9" (không là thành viên) | myRole null', () => {
        expect(toProject(row(), { userId: "u9" }).myRole).toBeNull();
    });
    test("F10-UTCID07 | N | archived_at có giá trị | archived true", () => {
        expect(toProject(row({ archived_at: "2026-12-10T00:00:00Z" })).archived).toBe(true);
    });
    test('F10-UTCID08 | N | owner_id có trong members | owner = "Chủ A", members = ["Chủ A","Quản lý B"]', () => {
        const project = toProject(row());
        expect(project.owner).toBe("Chủ A");
        expect(project.members).toEqual(["Chủ A", "Quản lý B"]);
    });
    test("F10-UTCID09 | A | project_members = undefined | memberList [], owner null", () => {
        const project = toProject(row({ project_members: undefined }));
        expect(project.memberList).toEqual([]);
        expect(project.owner).toBeNull();
    });
});

describe("F11 – toTask(row)", () => {
    const profile = (id, fullName) => ({ id, email: `${id}@mail.test`, full_name: fullName, avatar_url: null });
    const row = (overrides = {}) => ({
        id: "t1",
        project_id: "p1",
        title: "Viết test",
        description: "",
        status: "todo",
        priority: "medium",
        due_date: "2026-12-20",
        completed_at: null,
        created_by: "u1",
        task_assignees: [],
        task_todos: [],
        feature_flag_id: null,
        feature_flag: null,
        ...overrides,
    });

    test('F11-UTCID01 | N | status "in_progress", priority "high" | status "Đang làm", priority "Cao", statusCode giữ mã', () => {
        const task = toTask(row({ status: "in_progress", priority: "high" }));
        expect(task.status).toBe("Đang làm");
        expect(task.priority).toBe("Cao");
        expect(task.statusCode).toBe("in_progress");
        expect(task.priorityCode).toBe("high");
    });
    test("F11-UTCID02 | N | task_todos position 2,0,1 | todos sắp theo position 0,1,2", () => {
        const todos = [2, 0, 1].map((position) => ({ id: `td${position}`, content: `Mục ${position}`, is_done: false, position }));
        expect(toTask(row({ task_todos: todos })).todos.map((todo) => todo.position)).toEqual([0, 1, 2]);
    });
    test('F11-UTCID03 | N | 2 người được giao | assignee "An, Bình", assigneeIds [a,b]', () => {
        const task = toTask(row({ task_assignees: [{ user_id: "a", profile: profile("a", "An") }, { user_id: "b", profile: profile("b", "Bình") }] }));
        expect(task.assignee).toBe("An, Bình");
        expect(task.assigneeIds).toEqual(["a", "b"]);
    });
    test('F11-UTCID04 | B | due_date = null | dueDate ""', () => expect(toTask(row({ due_date: null })).dueDate).toBe(""));
    test("F11-UTCID05 | N | feature_flag có deleted_at | featureFlag.deleted = true", () => {
        const task = toTask(row({ feature_flag_id: "f1", feature_flag: { id: "f1", name: "Beta", enabled: true, deleted_at: "2026-12-10T00:00:00Z" } }));
        expect(task.featureFlag).toEqual({ id: "f1", name: "Beta", enabled: true, deleted: true });
    });
    test("F11-UTCID06 | N | không có feature_flag | featureFlag null, featureFlagId null", () => {
        const task = toTask(row({ feature_flag_id: undefined, feature_flag: undefined }));
        expect(task.featureFlag).toBeNull();
        expect(task.featureFlagId).toBeNull();
    });
    test('F11-UTCID07 | A | status = "archived" (ngoài enum) | status trả nguyên "archived"', () => {
        expect(toTask(row({ status: "archived" })).status).toBe("archived");
    });
    test("F11-UTCID08 | A | task_assignees có profile = null | bỏ qua người đó", () => {
        const task = toTask(row({ task_assignees: [{ user_id: "x", profile: null }, { user_id: "a", profile: profile("a", "An") }] }));
        expect(task.assigneeIds).toEqual(["a"]);
        expect(task.assignee).toBe("An");
    });
});

describe("F12 – toNotification(row) / relativeTime(iso, now)", () => {
    const NOW = new Date("2026-12-18T12:00:00Z").getTime();
    const ago = (ms) => new Date(NOW - ms).toISOString();
    const MIN = 60 * 1000;
    const HOUR = 60 * MIN;
    const DAY = 24 * HOUR;
    const notify = (createdAt, readAt = null) =>
        toNotification({ id: "n1", type: "task_assigned", title: "T", body: "B", created_at: createdAt, read_at: readAt, project_id: "p1", task_id: "t1", data: {} });

    beforeEach(() => {
        jest.useFakeTimers({ now: NOW });
    });
    afterEach(() => {
        jest.useRealTimers();
    });

    test('F12-UTCID01 | N | tạo cách đây 30 giây | time "Vừa xong"', () => expect(notify(ago(30 * 1000)).time).toBe("Vừa xong"));
    test('F12-UTCID02 | B | cách đây 59 phút | time "59 phút trước"', () => expect(notify(ago(59 * MIN)).time).toBe("59 phút trước"));
    test('F12-UTCID03 | B | cách đây 60 phút | time "1 giờ trước"', () => expect(notify(ago(60 * MIN)).time).toBe("1 giờ trước"));
    test('F12-UTCID04 | B | cách đây 23 giờ 59 phút | time "23 giờ trước"', () => expect(notify(ago(23 * HOUR + 59 * MIN)).time).toBe("23 giờ trước"));
    test('F12-UTCID05 | B | cách đây 24 giờ | time "1 ngày trước"', () => expect(notify(ago(24 * HOUR)).time).toBe("1 ngày trước"));
    test('F12-UTCID06 | B | cách đây 29 ngày | time "29 ngày trước"', () => expect(notify(ago(29 * DAY)).time).toBe("29 ngày trước"));
    test("F12-UTCID07 | B | cách đây 30 ngày | time là ngày dạng vi-VN", () => {
        const iso = ago(30 * DAY);
        expect(notify(iso).time).toBe(new Date(iso).toLocaleDateString("vi-VN"));
    });
    test('F12-UTCID08 | A | created_at ở tương lai (lệch giờ) | time "Vừa xong"', () => {
        expect(notify(new Date(NOW + 5 * MIN).toISOString()).time).toBe("Vừa xong");
    });
    test("F12-UTCID09 | N | read_at có giá trị | read true", () => {
        const notification = notify(ago(MIN), "2026-12-18T11:59:30Z");
        expect(notification.read).toBe(true);
        expect(notification.readAt).toBe("2026-12-18T11:59:30Z");
    });
});
