const crypto = require("crypto");
const express = require("express");
const { adminClient, createPublicClient } = require("../config/supabase");
const { PROFILE_COLUMNS } = require("../middleware/auth");
const { HttpError, badRequest, forbidden, notFound, unwrap } = require("../utils/http");
const { mapEnum, optionalString, parsePaging, requireEmail, requirePassword, requireString, requireUuid, searchTerm } = require("../utils/validate");
const { INPUT, toUser } = require("../utils/mappers");

const router = express.Router();

async function getProfile(db, id) {
    const profile = unwrap(await db.from("profiles").select(PROFILE_COLUMNS).eq("id", id).maybeSingle());
    if (!profile) throw notFound("Không tìm thấy tài khoản.");
    return profile;
}

/** Đồng bộ trạng thái khóa sang Supabase Auth (chỉ khi có secret key). */
async function syncAuthBan(userId, banned) {
    if (!adminClient) return;
    const { error } = await adminClient.auth.admin.updateUserById(userId, { ban_duration: banned ? "876000h" : "none" });
    if (error) console.warn("[admin] Không đồng bộ được ban với Supabase Auth:", error.message);
}

// GET /api/admin/users?q=&role=&status=&page=&pageSize=
router.get("/users", async (req, res) => {
    const { page, pageSize, from, to } = parsePaging(req.query);
    let query = req.auth.db.from("profiles").select(PROFILE_COLUMNS, { count: "exact" });

    const term = searchTerm(req.query.q);
    if (term) query = query.or(`email.ilike.*${term}*,full_name.ilike.*${term}*`);
    const role = mapEnum(req.query.role, INPUT.systemRole, "role", { optional: true });
    if (role) query = query.eq("system_role", role);
    const status = mapEnum(req.query.status, INPUT.accountStatus, "status", { optional: true });
    query = status ? query.eq("account_status", status) : query.neq("account_status", "deleted");

    const { data, error, count } = await query.order("created_at", { ascending: false }).range(from, to);
    if (error) unwrap({ error });
    res.json({ data: data.map(toUser), meta: { page, pageSize, total: count ?? data.length } });
});

// GET /api/admin/users/:id
router.get("/users/:id", async (req, res) => {
    res.json({ data: toUser(await getProfile(req.auth.db, requireUuid(req.params.id))) });
});

// POST /api/admin/users { fullName, email, role?, password? }
router.post("/users", async (req, res) => {
    const fullName = requireString(req.body?.fullName, "fullName", { max: 120 });
    const email = requireEmail(req.body?.email);
    const role = mapEnum(req.body?.role ?? "user", INPUT.systemRole, "role");
    const hasPassword = req.body?.password !== undefined && req.body.password !== "";
    const password = hasPassword ? requirePassword(req.body.password) : `${crypto.randomBytes(18).toString("base64url")}Aa1!`;

    let userId;
    let note;
    if (adminClient) {
        const { data, error } = await adminClient.auth.admin.createUser({
            email,
            password,
            email_confirm: true,
            user_metadata: { full_name: fullName },
        });
        if (error) {
            if (error.code === "email_exists" || /already/i.test(error.message)) throw new HttpError(409, "Email đã được đăng ký.", "EMAIL_EXISTS");
            throw new HttpError(400, error.message, "AUTH_ERROR");
        }
        userId = data.user.id;
        note = hasPassword ? "Tài khoản đã được tạo và kích hoạt." : "Tài khoản đã được tạo. Người dùng dùng chức năng Quên mật khẩu để đặt mật khẩu.";
    } else {
        // Không có secret key: tạo qua luồng đăng ký thường (người dùng cần xác thực email)
        const { data, error } = await createPublicClient().auth.signUp({
            email,
            password,
            options: { data: { full_name: fullName } },
        });
        if (error) throw new HttpError(error.status && error.status < 500 ? error.status : 400, error.message, "AUTH_ERROR");
        if (!data.user || (Array.isArray(data.user.identities) && data.user.identities.length === 0)) {
            throw new HttpError(409, "Email đã được đăng ký.", "EMAIL_EXISTS");
        }
        userId = data.user.id;
        note = "Tài khoản đã được tạo. Người dùng cần xác thực email" + (hasPassword ? "." : " và dùng Quên mật khẩu để đặt mật khẩu.");
    }

    const updates = { full_name: fullName };
    if (role !== "user") updates.system_role = role;
    const profile = unwrap(
        await req.auth.db.from("profiles").update(updates).eq("id", userId).select(PROFILE_COLUMNS).maybeSingle(),
    );
    res.status(201).json({ data: profile ? toUser(profile) : { id: userId, email, fullName }, message: note });
});

// PATCH /api/admin/users/:id { fullName?, role?, status?, statusReason? }
router.patch("/users/:id", async (req, res) => {
    const id = requireUuid(req.params.id);
    const body = req.body ?? {};
    const current = await getProfile(req.auth.db, id);
    const updates = {};

    if (body.fullName !== undefined) updates.full_name = requireString(body.fullName, "fullName", { max: 120 });
    const role = mapEnum(body.role, INPUT.systemRole, "role", { optional: true });
    const status = mapEnum(body.status, INPUT.accountStatus, "status", { optional: true });
    if (id === req.auth.user.id && ((role && role !== "admin") || (status && status !== "active"))) {
        throw forbidden("Bạn không thể tự hạ quyền hoặc khóa tài khoản của chính mình.");
    }
    if (role) updates.system_role = role;
    if (status) {
        updates.account_status = status;
        updates.banned_at = status === "banned" ? current.banned_at ?? new Date().toISOString() : null;
        updates.deleted_at = status === "deleted" ? new Date().toISOString() : null;
    }
    if (body.statusReason !== undefined) updates.status_reason = optionalString(body.statusReason, "statusReason", { max: 500 }) || null;
    if (!Object.keys(updates).length) throw badRequest("Không có thông tin nào để cập nhật.");

    const profile = unwrap(
        await req.auth.db.from("profiles").update(updates).eq("id", id).select(PROFILE_COLUMNS).single(),
        "Không thể cập nhật tài khoản.",
    );
    if (status && status !== current.account_status) await syncAuthBan(id, status !== "active");
    res.json({ data: toUser(profile) });
});

// DELETE /api/admin/users/:id  (xóa mềm: account_status = deleted)
router.delete("/users/:id", async (req, res) => {
    const id = requireUuid(req.params.id);
    if (id === req.auth.user.id) throw forbidden("Bạn không thể xóa tài khoản của chính mình.");
    await getProfile(req.auth.db, id);
    const profile = unwrap(
        await req.auth.db
            .from("profiles")
            .update({ account_status: "deleted", deleted_at: new Date().toISOString() })
            .eq("id", id)
            .select(PROFILE_COLUMNS)
            .single(),
    );
    await syncAuthBan(id, true);
    res.json({ data: toUser(profile) });
});

module.exports = router;
