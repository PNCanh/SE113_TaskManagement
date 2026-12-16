const { createPublicClient, createUserClient } = require("../config/supabase");
const { HttpError, unauthorized, forbidden } = require("../utils/http");

const PROFILE_COLUMNS =
    "id, email, full_name, avatar_url, notify_email, notify_in_app, system_role, account_status, status_reason, auth_provider, created_at, updated_at";

function readBearer(req) {
    const header = req.headers.authorization || "";
    const [scheme, token] = header.split(" ");
    return scheme?.toLowerCase() === "bearer" && token ? token : null;
}

/** Nạp profile và chặn tài khoản bị khóa / đã xóa. */
async function loadActiveProfile(db, userId) {
    const { data: profile, error } = await db.from("profiles").select(PROFILE_COLUMNS).eq("id", userId).maybeSingle();
    if (error) {
        const err = new HttpError(500, "Không đọc được hồ sơ người dùng. Đã chạy migration Supabase chưa?", "PROFILE_ERROR");
        err.cause = error;
        throw err;
    }
    if (!profile) throw forbidden("Tài khoản chưa có hồ sơ. Hãy chạy migration để backfill profiles.");
    if (profile.account_status === "banned") throw new HttpError(403, "Tài khoản đã bị khóa.", "ACCOUNT_BANNED");
    if (profile.account_status === "deleted") throw new HttpError(403, "Tài khoản đã bị xóa.", "ACCOUNT_DELETED");
    return profile;
}

/**
 * Xác thực access token của Supabase. Gắn vào req.auth:
 *   user    — user của Supabase Auth
 *   profile — dòng public.profiles
 *   db      — Supabase client chạy dưới quyền user (áp dụng RLS)
 */
async function requireAuth(req, _res, next) {
    const token = readBearer(req);
    if (!token) throw unauthorized();

    const { data, error } = await createPublicClient().auth.getUser(token);
    if (error || !data?.user) throw unauthorized("Phiên đăng nhập không hợp lệ hoặc đã hết hạn.");

    const db = createUserClient(token);
    const profile = await loadActiveProfile(db, data.user.id);
    req.auth = { user: data.user, profile, token, db };
    next();
}

function requireAdmin(req, _res, next) {
    if (req.auth?.profile?.system_role !== "admin") throw forbidden("Chỉ quản trị viên được phép truy cập.");
    next();
}

module.exports = { requireAuth, requireAdmin, loadActiveProfile, PROFILE_COLUMNS };
