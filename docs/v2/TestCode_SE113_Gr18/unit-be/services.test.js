// F13–F15: be/src/services/taskService.js – readTaskInput, readTodoContents, resolveFeatureFlag
// F16–F17: be/src/services/projectAccess.js – getProjectAccess, resolveProjectMembers
// Supabase được giả lập bằng fakeSupabase (builder ghi lại truy vấn).
jest.mock("@be/config/supabase", () => require("./helpers/supabaseMock"));

const { readTaskInput, readTodoContents, resolveFeatureFlag } = require("@be/services/taskService");
const { getProjectAccess, resolveProjectMembers } = require("@be/services/projectAccess");
const { fakeSupabase } = require("./helpers/fakeSupabase");

const PROJECT = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const FLAG = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const U1 = "11111111-1111-4111-8111-111111111111";
const U2 = "22222222-2222-4222-8222-222222222222";
const U9 = "99999999-9999-4999-8999-999999999999";

async function rejection(promise) {
    try {
        await promise;
    } catch (error) {
        return error;
    }
    throw new Error("Hàm không ném lỗi như mong đợi");
}

function syncError(fn) {
    try {
        fn();
    } catch (error) {
        return error;
    }
    throw new Error("Hàm không ném lỗi như mong đợi");
}

const reqWith = (db, { userId = U1, systemRole = "user" } = {}) => ({
    auth: { db, user: { id: userId }, profile: { id: userId, system_role: systemRole } },
});

describe("F13 – readTaskInput(body, {partial})", () => {
    test('F13-UTCID01 | N | tạo mới: title "Viết test", status "Đang làm", priority "Cao", dueDate "2026-12-20" | {title, description "", status in_progress, priority high, due_date}', () => {
        const input = readTaskInput({ title: "Viết test", status: "Đang làm", priority: "Cao", dueDate: "2026-12-20" }, { partial: false });
        expect(input).toEqual({ title: "Viết test", description: "", status: "in_progress", priority: "high", due_date: "2026-12-20" });
    });
    test("F13-UTCID02 | A | tạo mới, thiếu title | throw 400 title bắt buộc", () => {
        const error = syncError(() => readTaskInput({ description: "x" }, { partial: false }));
        expect(error.status).toBe(400);
        expect(error.details.field).toBe("title");
        expect(error.message).toContain("bắt buộc");
    });
    test('F13-UTCID03 | N | tạo mới, không có description | description ""', () => {
        expect(readTaskInput({ title: "A" }, { partial: false }).description).toBe("");
    });
    test('F13-UTCID04 | N | cập nhật (partial) {status: "done"} | chỉ có {status: "done"}', () => {
        expect(readTaskInput({ status: "done" }, { partial: true })).toEqual({ status: "done" });
    });
    test("F13-UTCID05 | N | cập nhật (partial) body rỗng | {}", () => {
        expect(readTaskInput({}, { partial: true })).toEqual({});
    });
    test('F13-UTCID06 | A | cập nhật (partial) {title: ""} | throw 400', () => {
        expect(syncError(() => readTaskInput({ title: "" }, { partial: true })).status).toBe(400);
    });
    test('F13-UTCID07 | A | priority = "very high" | throw 400 priority không hợp lệ', () => {
        const error = syncError(() => readTaskInput({ title: "A", priority: "very high" }, { partial: false }));
        expect(error.status).toBe(400);
        expect(error.details.field).toBe("priority");
        expect(error.message).toContain("không hợp lệ");
    });
    test('F13-UTCID08 | A | dueDate = "2026-02-30" | throw 400 dueDate sai định dạng', () => {
        const error = syncError(() => readTaskInput({ title: "A", dueDate: "2026-02-30" }, { partial: false }));
        expect(error.status).toBe(400);
        expect(error.details.field).toBe("dueDate");
    });
    test("F13-UTCID09 | N | dueDate = null (gỡ hạn) | due_date null", () => {
        expect(readTaskInput({ title: "A", dueDate: null }, { partial: false }).due_date).toBeNull();
    });
    test("F13-UTCID10 | B | title dài 300 ký tự (max) | hợp lệ", () => {
        expect(readTaskInput({ title: "t".repeat(300) }, { partial: false }).title).toHaveLength(300);
    });
    test("F13-UTCID11 | B | title dài 301 ký tự | throw 400 tối đa 300", () => {
        const error = syncError(() => readTaskInput({ title: "t".repeat(301) }, { partial: false }));
        expect(error.status).toBe(400);
        expect(error.message).toContain("tối đa 300");
    });
    test('F13-UTCID12 | N | cập nhật {description: null} | description ""', () => {
        expect(readTaskInput({ description: null }, { partial: true })).toEqual({ description: "" });
    });
});

describe("F14 – readTodoContents(todos)", () => {
    test("F14-UTCID01 | N | todos = undefined | []", () => expect(readTodoContents(undefined)).toEqual([]));
    test('F14-UTCID02 | A | todos = "abc" (không phải mảng) | throw 400 "todos" phải là mảng', () => {
        const error = syncError(() => readTodoContents("abc"));
        expect(error.status).toBe(400);
        expect(error.message).toContain('"todos" phải là mảng');
    });
    test('F14-UTCID03 | N | todos = ["  a ", "", "b"] | ["a", "b"]', () => expect(readTodoContents(["  a ", "", "b"])).toEqual(["a", "b"]));
    test('F14-UTCID04 | N | todos = [{content:"x"}, {content:" "}, null, 5] | ["x"]', () => {
        expect(readTodoContents([{ content: "x" }, { content: " " }, null, 5])).toEqual(["x"]);
    });
    test("F14-UTCID05 | B | 1 mục dài 600 ký tự | cắt còn 500 ký tự", () => {
        const [content] = readTodoContents(["m".repeat(600)]);
        expect(content).toHaveLength(500);
    });
    test("F14-UTCID06 | B | todos = [] | []", () => expect(readTodoContents([])).toEqual([]));
});

describe("F15 – resolveFeatureFlag(req, projectId, value, currentFlagId)", () => {
    test("F15-UTCID01 | N | value = undefined | return undefined, không truy vấn DB", async () => {
        const db = fakeSupabase();
        await expect(resolveFeatureFlag(reqWith(db), PROJECT, undefined)).resolves.toBeUndefined();
        expect(db.calls).toHaveLength(0);
    });
    test("F15-UTCID02 | N | value = null | return null (gỡ flag)", async () => {
        await expect(resolveFeatureFlag(reqWith(fakeSupabase()), PROJECT, null)).resolves.toBeNull();
    });
    test('F15-UTCID03 | N | value = "" | return null (gỡ flag)', async () => {
        await expect(resolveFeatureFlag(reqWith(fakeSupabase()), PROJECT, "")).resolves.toBeNull();
    });
    test('F15-UTCID04 | A | value = "abc" (không phải uuid) | throw 400 "Feature flag không hợp lệ."', async () => {
        const error = await rejection(resolveFeatureFlag(reqWith(fakeSupabase()), PROJECT, "abc"));
        expect(error.status).toBe(400);
        expect(error.message).toBe("Feature flag không hợp lệ.");
    });
    test("F15-UTCID05 | N | value = flag đang gắn sẵn trên task (currentFlagId) | return value, không truy vấn DB", async () => {
        const db = fakeSupabase();
        await expect(resolveFeatureFlag(reqWith(db), PROJECT, FLAG, FLAG)).resolves.toBe(FLAG);
        expect(db.calls).toHaveLength(0);
    });
    test("F15-UTCID06 | N | flag thuộc dự án và đang bật | return id flag", async () => {
        const db = fakeSupabase({ "project_feature_flags.select": { data: { id: FLAG, enabled: true } } });
        await expect(resolveFeatureFlag(reqWith(db), PROJECT, FLAG)).resolves.toBe(FLAG);
        const [query] = db.queries("project_feature_flags");
        expect(query.filter("eq", "project_id")).toBe(PROJECT);
        expect(query.filter("is", "deleted_at")).toBeNull();
    });
    test('F15-UTCID07 | A | flag không thuộc dự án / đã xóa (DB trả null) | throw 400 "không thuộc dự án này"', async () => {
        const db = fakeSupabase({ "project_feature_flags.select": { data: null } });
        const error = await rejection(resolveFeatureFlag(reqWith(db), PROJECT, FLAG));
        expect(error.status).toBe(400);
        expect(error.message).toContain("không thuộc dự án này");
    });
    test('F15-UTCID08 | A | flag đang tắt | throw 400 "đang tắt"', async () => {
        const db = fakeSupabase({ "project_feature_flags.select": { data: { id: FLAG, enabled: false } } });
        const error = await rejection(resolveFeatureFlag(reqWith(db), PROJECT, FLAG));
        expect(error.status).toBe(400);
        expect(error.message).toContain("đang tắt");
    });
});

describe("F16 – getProjectAccess(req, projectId)", () => {
    const projectWith = (members) => ({ data: { id: PROJECT, name: "P", owner_id: U1, archived_at: null, project_members: members } });
    const accessAs = (role, options) =>
        getProjectAccess(reqWith(fakeSupabase({ "projects.select": projectWith([{ user_id: U1, role: "owner" }, ...(role ? [{ user_id: U2, role }] : [])]) }), options), PROJECT);

    test('F16-UTCID01 | A | projectId = "abc" (không phải uuid) | throw 404 "Không tìm thấy dự án."', async () => {
        const db = fakeSupabase();
        const error = await rejection(getProjectAccess(reqWith(db), "abc"));
        expect(error.status).toBe(404);
        expect(error.message).toBe("Không tìm thấy dự án.");
        expect(db.calls).toHaveLength(0);
    });
    test("F16-UTCID02 | A | dự án không tồn tại / bị RLS ẩn | throw 404", async () => {
        const error = await rejection(getProjectAccess(reqWith(fakeSupabase({ "projects.select": { data: null } })), PROJECT));
        expect(error.status).toBe(404);
    });
    test("F16-UTCID03 | N | user là owner | isOwner, canEdit, canManage = true", async () => {
        const access = await getProjectAccess(reqWith(fakeSupabase({ "projects.select": projectWith([{ user_id: U1, role: "owner" }]) })), PROJECT);
        expect(access).toMatchObject({ role: "owner", isOwner: true, canView: true, canEdit: true, canManage: true });
    });
    test("F16-UTCID04 | N | user có vai trò admin (quản lý) | canEdit, canManage = true, isOwner = false", async () => {
        const access = await accessAs("admin", { userId: U2 });
        expect(access).toMatchObject({ role: "admin", isOwner: false, canEdit: true, canManage: true });
    });
    test("F16-UTCID05 | N | user là member | canEdit = true, canManage = false", async () => {
        const access = await accessAs("member", { userId: U2 });
        expect(access).toMatchObject({ role: "member", canEdit: true, canManage: false });
    });
    test("F16-UTCID06 | N | user là viewer | canEdit = false, canManage = false", async () => {
        const access = await accessAs("viewer", { userId: U2 });
        expect(access).toMatchObject({ role: "viewer", canEdit: false, canManage: false });
    });
    test("F16-UTCID07 | N | admin hệ thống, không là thành viên | role null, canEdit = canManage = true", async () => {
        const access = await accessAs(null, { userId: U9, systemRole: "admin" });
        expect(access).toMatchObject({ role: null, isSystemAdmin: true, canEdit: true, canManage: true });
    });
    test("F16-UTCID08 | N | select tùy chỉnh không kèm project_members | truy vấn project_members lấy role = member", async () => {
        const db = fakeSupabase({
            "projects.select": { data: { id: PROJECT, archived_at: null, owner_id: U1 } },
            "project_members.select": { data: { role: "member" } },
        });
        const access = await getProjectAccess(reqWith(db, { userId: U2 }), PROJECT, { select: "id, archived_at, owner_id" });
        expect(access.role).toBe("member");
        expect(access.canEdit).toBe(true);
        const [query] = db.queries("project_members");
        expect(query.filter("eq", "project_id")).toBe(PROJECT);
        expect(query.filter("eq", "user_id")).toBe(U2);
    });
    test("F16-UTCID09 | A | user thường không có vai trò trong dự án | canEdit = canManage = false", async () => {
        const access = await accessAs(null, { userId: U9 });
        expect(access).toMatchObject({ role: null, canEdit: false, canManage: false });
    });
});

describe("F17 – resolveProjectMembers(req, projectId, refs)", () => {
    const membersDb = () =>
        fakeSupabase({
            "project_members.select": {
                data: [
                    { user_id: U1, profile: { id: U1, email: "owner@mail.test" } },
                    { user_id: U2, profile: { id: U2, email: "member@mail.test" } },
                ],
            },
        });

    test("F17-UTCID01 | N | refs = undefined | return undefined (không đổi người được giao)", async () => {
        await expect(resolveProjectMembers(reqWith(membersDb()), PROJECT, undefined)).resolves.toBeUndefined();
    });
    test('F17-UTCID02 | A | refs = "x" (không phải mảng) | throw 400 "phải là mảng"', async () => {
        const error = await rejection(resolveProjectMembers(reqWith(membersDb()), PROJECT, "x"));
        expect(error.status).toBe(400);
        expect(error.message).toContain("phải là mảng");
    });
    test("F17-UTCID03 | B | refs = [] | return [] (bỏ giao tất cả)", async () => {
        await expect(resolveProjectMembers(reqWith(membersDb()), PROJECT, [])).resolves.toEqual([]);
    });
    test("F17-UTCID04 | N | refs = [uuid thành viên] | return [uuid]", async () => {
        await expect(resolveProjectMembers(reqWith(membersDb()), PROJECT, [U2])).resolves.toEqual([U2]);
    });
    test('F17-UTCID05 | N | refs = ["MEMBER@mail.TEST"] (email khác hoa thường) | return [U2]', async () => {
        await expect(resolveProjectMembers(reqWith(membersDb()), PROJECT, ["MEMBER@mail.TEST"])).resolves.toEqual([U2]);
    });
    test('F17-UTCID06 | A | refs = ["not-an-email"] | throw 400 "chỉ chứa id hoặc email"', async () => {
        const error = await rejection(resolveProjectMembers(reqWith(membersDb()), PROJECT, ["not-an-email"]));
        expect(error.status).toBe(400);
        expect(error.message).toContain("chỉ chứa id hoặc email");
    });
    test('F17-UTCID07 | A | refs = [uuid không phải thành viên] | throw 400 "không phải thành viên dự án"', async () => {
        const error = await rejection(resolveProjectMembers(reqWith(membersDb()), PROJECT, [U9]));
        expect(error.status).toBe(400);
        expect(error.message).toContain("không phải thành viên dự án");
    });
    test("F17-UTCID08 | N | refs = [U2, email của U2] (trùng người) | return [U2] (loại trùng)", async () => {
        await expect(resolveProjectMembers(reqWith(membersDb()), PROJECT, [U2, "member@mail.test"])).resolves.toEqual([U2]);
    });
    test('F17-UTCID09 | B | refs = ["  ", null] (giá trị rỗng) | return []', async () => {
        await expect(resolveProjectMembers(reqWith(membersDb()), PROJECT, ["  ", null])).resolves.toEqual([]);
    });
});
