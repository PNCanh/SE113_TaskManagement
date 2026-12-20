// F18: be/src/middleware/auth.js – requireAuth / requireAdmin
// F19: be/src/middleware/error.js – errorHandler / notFoundHandler (ứng dụng Express thật + supertest)
jest.mock("@be/config/supabase", () => require("./helpers/supabaseMock"));

const express = require("express");
const request = require("supertest");
const supabase = require("@be/config/supabase");
const { requireAuth, requireAdmin } = require("@be/middleware/auth");
const { errorHandler, notFoundHandler } = require("@be/middleware/error");
const { HttpError, conflict } = require("@be/utils/http");
const { fakeSupabase } = require("./helpers/fakeSupabase");

const USER = { id: "11111111-1111-4111-8111-111111111111", email: "member@mail.test" };

function mockAuth({ getUser, profile, profileError } = {}) {
    const db = fakeSupabase({ "profiles.select": { data: profile ?? null, error: profileError ?? null } });
    supabase.createPublicClient.mockImplementation(() => ({
        auth: {
            getUser:
                getUser ??
                (async (token) => (token === "good" ? { data: { user: USER }, error: null } : { data: { user: null }, error: { message: "invalid JWT" } })),
        },
    }));
    supabase.createUserClient.mockImplementation(() => db);
    return db;
}

async function runRequireAuth(authorization) {
    const req = { headers: authorization === undefined ? {} : { authorization } };
    const next = jest.fn();
    let error = null;
    try {
        await requireAuth(req, {}, next);
    } catch (err) {
        error = err;
    }
    return { req, next, error };
}

const activeProfile = { id: USER.id, email: USER.email, full_name: "Member", system_role: "user", account_status: "active" };

describe("F18 – requireAuth / requireAdmin", () => {
    test("F18-UTCID01 | A | không có header Authorization | throw 401", async () => {
        mockAuth({ profile: activeProfile });
        const { error, next } = await runRequireAuth(undefined);
        expect(error.status).toBe(401);
        expect(next).not.toHaveBeenCalled();
    });
    test('F18-UTCID02 | A | Authorization = "Basic abc" | throw 401', async () => {
        mockAuth({ profile: activeProfile });
        const { error } = await runRequireAuth("Basic abc");
        expect(error.status).toBe(401);
    });
    test('F18-UTCID03 | A | Bearer token sai / hết hạn | throw 401 "Phiên đăng nhập không hợp lệ"', async () => {
        mockAuth({ profile: activeProfile });
        const { error } = await runRequireAuth("Bearer expired");
        expect(error.status).toBe(401);
        expect(error.message).toContain("Phiên đăng nhập không hợp lệ");
    });
    test("F18-UTCID04 | N | token hợp lệ, profile active | gắn req.auth {user, profile, token, db}, gọi next()", async () => {
        const db = mockAuth({ profile: activeProfile });
        const { error, req, next } = await runRequireAuth("Bearer good");
        expect(error).toBeNull();
        expect(next).toHaveBeenCalledTimes(1);
        expect(req.auth).toEqual({ user: USER, profile: activeProfile, token: "good", db });
        expect(supabase.createUserClient).toHaveBeenCalledWith("good");
    });
    test('F18-UTCID05 | B | scheme viết thường "bearer good" | chấp nhận, gọi next()', async () => {
        mockAuth({ profile: activeProfile });
        const { error, next } = await runRequireAuth("bearer good");
        expect(error).toBeNull();
        expect(next).toHaveBeenCalledTimes(1);
    });
    test("F18-UTCID06 | A | profile account_status = banned | throw 403 ACCOUNT_BANNED", async () => {
        mockAuth({ profile: { ...activeProfile, account_status: "banned" } });
        const { error } = await runRequireAuth("Bearer good");
        expect(error.status).toBe(403);
        expect(error.code).toBe("ACCOUNT_BANNED");
    });
    test("F18-UTCID07 | A | profile account_status = deleted | throw 403 ACCOUNT_DELETED", async () => {
        mockAuth({ profile: { ...activeProfile, account_status: "deleted" } });
        const { error } = await runRequireAuth("Bearer good");
        expect(error.status).toBe(403);
        expect(error.code).toBe("ACCOUNT_DELETED");
    });
    test("F18-UTCID08 | A | chưa có dòng profiles | throw 403", async () => {
        mockAuth({ profile: null });
        const { error } = await runRequireAuth("Bearer good");
        expect(error.status).toBe(403);
    });
    test("F18-UTCID09 | A | đọc profiles lỗi (chưa chạy migration) | throw 500 PROFILE_ERROR", async () => {
        mockAuth({ profileError: { code: "42P01", message: 'relation "profiles" does not exist' } });
        const { error } = await runRequireAuth("Bearer good");
        expect(error.status).toBe(500);
        expect(error.code).toBe("PROFILE_ERROR");
    });
    test("F18-UTCID10 | N | requireAdmin, system_role = admin | gọi next()", () => {
        const next = jest.fn();
        requireAdmin({ auth: { profile: { system_role: "admin" } } }, {}, next);
        expect(next).toHaveBeenCalledTimes(1);
    });
    test('F18-UTCID11 | A | requireAdmin, system_role = user | throw 403 "Chỉ quản trị viên"', () => {
        const next = jest.fn();
        let error = null;
        try {
            requireAdmin({ auth: { profile: { system_role: "user" } } }, {}, next);
        } catch (err) {
            error = err;
        }
        expect(error.status).toBe(403);
        expect(error.message).toContain("Chỉ quản trị viên");
        expect(next).not.toHaveBeenCalled();
    });
});

describe("F19 – errorHandler / notFoundHandler", () => {
    /** Ứng dụng nhỏ dùng đúng 2 middleware lỗi của BE để ném lỗi tùy ý từ handler. */
    function miniApp() {
        const app = express();
        app.use(express.json({ limit: "1mb" }));
        app.get("/conflict", () => {
            throw conflict("Dữ liệu đã tồn tại.");
        });
        app.get("/crash", () => {
            throw new Error("secret stack detail");
        });
        app.get("/details", () => {
            throw new HttpError(400, "Sai dữ liệu", "BAD_REQUEST", { field: "title" });
        });
        app.use(notFoundHandler);
        app.use(errorHandler);
        return app;
    }

    let app;
    beforeAll(() => {
        mockAuth({ profile: activeProfile });
        app = require("@be/app");
    });
    beforeEach(() => {
        jest.spyOn(console, "error").mockImplementation(() => {});
    });

    test('F19-UTCID01 | A | GET /khong-ton-tai | 404 {code NOT_FOUND, message "Không tìm thấy GET /khong-ton-tai"}', async () => {
        const res = await request(app).get("/khong-ton-tai");
        expect(res.status).toBe(404);
        expect(res.body.error).toEqual({ code: "NOT_FOUND", message: "Không tìm thấy GET /khong-ton-tai" });
    });
    test("F19-UTCID02 | A | body JSON sai cú pháp | 400 INVALID_JSON", async () => {
        const res = await request(app).post("/api/auth/login").set("Content-Type", "application/json").send("{bad json");
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe("INVALID_JSON");
    });
    test("F19-UTCID03 | N | handler ném HttpError 409 | 409 {code CONFLICT, message gốc}", async () => {
        const res = await request(miniApp()).get("/conflict");
        expect(res.status).toBe(409);
        expect(res.body.error).toEqual({ code: "CONFLICT", message: "Dữ liệu đã tồn tại." });
    });
    test('F19-UTCID04 | A | handler ném Error thường | 500 {code INTERNAL_ERROR, message "Lỗi máy chủ."} (ẩn chi tiết)', async () => {
        const res = await request(miniApp()).get("/crash");
        expect(res.status).toBe(500);
        expect(res.body.error).toEqual({ code: "INTERNAL_ERROR", message: "Lỗi máy chủ." });
        expect(JSON.stringify(res.body)).not.toContain("secret stack detail");
    });
    test("F19-UTCID05 | N | HttpError có details | response kèm details", async () => {
        const res = await request(miniApp()).get("/details");
        expect(res.status).toBe(400);
        expect(res.body.error.details).toEqual({ field: "title" });
    });
    test('F19-UTCID06 | N | GET /health | 200 {status: "ok"}', async () => {
        const res = await request(app).get("/health");
        expect(res.status).toBe(200);
        expect(res.body).toEqual({ status: "ok" });
    });
    // DEF-U-04: errorHandler không xử lý 'entity.too.large' ⇒ trả 500 thay vì 413 → test này FAIL.
    test("F19-UTCID07 | B | body JSON lớn hơn 1 MB | 413 Payload Too Large (không phải 500)", async () => {
        const big = JSON.stringify({ email: "a@b.c", password: "x".repeat(1.1 * 1024 * 1024) });
        const res = await request(app).post("/api/auth/login").set("Content-Type", "application/json").send(big);
        expect(res.status).toBe(413);
    });
    test("F19-UTCID08 | A | gọi API cần đăng nhập không kèm token | 401 UNAUTHORIZED", async () => {
        const res = await request(app).get("/api/me");
        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe("UNAUTHORIZED");
    });
});
