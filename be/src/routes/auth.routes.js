const express = require("express");
const env = require("../config/env");
const { createPublicClient, createUserClient, createPkceClient } = require("../config/supabase");
const { requireAuth, loadActiveProfile } = require("../middleware/auth");
const { createFlow, takeFlow, issueSessionCode, takeSessionCode } = require("../services/authFlowStore");
const { HttpError, badRequest, unauthorized } = require("../utils/http");
const { requireEmail, requirePassword, requireString } = require("../utils/validate");
const { toUser } = require("../utils/mappers");

const router = express.Router();

const toSession = (session) =>
    session && {
        accessToken: session.access_token,
        refreshToken: session.refresh_token,
        expiresIn: session.expires_in,
        expiresAt: session.expires_at,
        tokenType: session.token_type,
    };

/** Chỉ cho phép chuyển hướng về FE đã khai báo, tránh open redirect. */
function safeRedirect(value, fallback) {
    if (typeof value !== "string" || !value) return fallback;
    try {
        const url = new URL(value);
        const allowed = [env.frontendUrl, ...env.corsOrigins].map((origin) => new URL(origin).origin);
        return allowed.includes(url.origin) ? url.toString() : fallback;
    } catch {
        return fallback;
    }
}

/** Gắn tham số vào phần query (trước dấu #) để không làm hỏng hash-route của FE. */
function withQuery(target, params) {
    const url = new URL(target);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    return url.toString();
}

/** Trả session + profile; từ chối tài khoản bị khóa / đã xóa. */
async function sessionResponse(session) {
    const db = createUserClient(session.access_token);
    try {
        const profile = await loadActiveProfile(db, session.user.id);
        return { user: toUser(profile), session: toSession(session) };
    } catch (error) {
        await revokeSession(session);
        throw error;
    }
}

async function revokeSession(session) {
    try {
        const client = createPublicClient();
        await client.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token });
        await client.auth.signOut({ scope: "local" });
    } catch {
        // bỏ qua: token sẽ tự hết hạn
    }
}

function authError(error, fallback) {
    const message = String(error?.message || "").toLowerCase();
    const code = error?.code || "";
    if (code === "invalid_credentials" || message.includes("invalid login credentials")) {
        return unauthorized("Email hoặc mật khẩu không đúng.");
    }
    if (code === "email_not_confirmed" || message.includes("email not confirmed")) {
        return new HttpError(403, "Email chưa được xác thực. Vui lòng kiểm tra hộp thư.", "EMAIL_NOT_CONFIRMED");
    }
    if (code === "user_already_exists" || message.includes("already registered")) {
        return new HttpError(409, "Email đã được đăng ký.", "EMAIL_EXISTS");
    }
    if (code === "weak_password" || message.includes("password")) {
        return badRequest(error.message);
    }
    if (error?.status === 429 || code === "over_email_send_rate_limit" || code === "over_request_rate_limit") {
        return new HttpError(429, "Bạn thao tác quá nhanh, vui lòng thử lại sau.", "RATE_LIMITED");
    }
    return new HttpError(error?.status && error.status < 500 ? error.status : 500, fallback, "AUTH_ERROR");
}

// POST /api/auth/register
router.post("/register", async (req, res) => {
    const fullName = requireString(req.body?.fullName, "fullName", { max: 120 });
    const email = requireEmail(req.body?.email);
    const password = requirePassword(req.body?.password);
    if (req.body?.confirmPassword !== undefined && req.body.confirmPassword !== password) {
        throw badRequest("Mật khẩu xác nhận không khớp.", { field: "confirmPassword" });
    }

    const { data, error } = await createPublicClient().auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName }, emailRedirectTo: safeRedirect(req.body?.redirectTo, `${env.frontendUrl}/#login`) },
    });
    if (error) throw authError(error, "Không thể đăng ký tài khoản.");

    // Supabase trả user không có identities khi email đã tồn tại (chống dò email)
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        throw new HttpError(409, "Email đã được đăng ký.", "EMAIL_EXISTS");
    }

    if (data.session) {
        return res.status(201).json({ data: { ...(await sessionResponse(data.session)), needsEmailConfirmation: false } });
    }
    res.status(201).json({
        data: {
            user: { id: data.user?.id, email, fullName },
            session: null,
            needsEmailConfirmation: true,
            message: "Đăng ký thành công! Vui lòng kiểm tra email để xác thực tài khoản.",
        },
    });
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
    const email = requireEmail(req.body?.email);
    if (typeof req.body?.password !== "string" || !req.body.password) {
        throw badRequest("Vui lòng nhập đầy đủ Email và Mật khẩu.", { field: "password" });
    }
    const { data, error } = await createPublicClient().auth.signInWithPassword({ email, password: req.body.password });
    if (error) throw authError(error, "Không thể đăng nhập.");
    res.json({ data: await sessionResponse(data.session) });
});

// POST /api/auth/refresh
router.post("/refresh", async (req, res) => {
    const refreshToken = requireString(req.body?.refreshToken, "refreshToken", { max: 4000 });
    const { data, error } = await createPublicClient().auth.refreshSession({ refresh_token: refreshToken });
    if (error || !data.session) throw unauthorized("Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
    res.json({ data: await sessionResponse(data.session) });
});

// POST /api/auth/logout  (body: { refreshToken })
router.post("/logout", requireAuth, async (req, res) => {
    if (typeof req.body?.refreshToken === "string" && req.body.refreshToken) {
        await revokeSession({ access_token: req.auth.token, refresh_token: req.body.refreshToken });
    }
    res.json({ data: { success: true } });
});

// GET /api/auth/google?redirectTo=<url FE>  -> { url }   (thêm ?redirect=1 để chuyển hướng luôn)
router.get("/google", async (req, res) => {
    const redirectTo = safeRedirect(req.query.redirectTo, `${env.frontendUrl}/#home`);
    const flow = createFlow("oauth", { redirectTo });
    const { data, error } = await createPkceClient(flow.storage).auth.signInWithOAuth({
        provider: "google",
        options: {
            redirectTo: `${env.backendUrl}/api/auth/callback?flow=${flow.id}`,
            skipBrowserRedirect: true,
            queryParams: { prompt: "select_account" },
        },
    });
    if (error || !data?.url) throw authError(error, "Không thể khởi tạo đăng nhập Google.");
    console.log(`[auth] google flow started -> return to ${redirectTo}`);
    if (req.query.redirect === "1") return res.redirect(data.url);
    res.json({ data: { url: data.url } });
});

// GET /api/auth/callback?flow=...&code=...  (Supabase chuyển hướng về đây)
router.get("/callback", async (req, res) => {
    const flow = typeof req.query.flow === "string" ? takeFlow(req.query.flow) : null;
    const fallback = `${env.frontendUrl}/#login`;
    console.log(`[auth] callback received: flow=${flow ? flow.type : "unknown/expired"} code=${req.query.code ? "yes" : "no"}`);
    if (!flow) return res.redirect(withQuery(fallback, { auth_error: "Liên kết đã hết hạn, vui lòng thử lại." }));

    const providerError = req.query.error_description || req.query.error;
    if (providerError || typeof req.query.code !== "string") {
        console.warn(`[auth] ${flow.type} callback error: ${providerError || "missing code"}`);
        return res.redirect(withQuery(flow.redirectTo, { auth_error: String(providerError || "Thiếu mã xác thực.") }));
    }

    const { data, error } = await createPkceClient(flow.storage).auth.exchangeCodeForSession(req.query.code);
    if (error || !data.session) {
        console.warn(`[auth] ${flow.type} code exchange failed: ${error?.code || ""} ${error?.message || "no session"}`);
        return res.redirect(withQuery(flow.redirectTo, { auth_error: "Xác thực thất bại, vui lòng thử lại." }));
    }

    console.log(`[auth] ${flow.type} callback OK: ${data.session.user.email}`);
    const code = issueSessionCode({ type: flow.type, session: data.session });
    const param = flow.type === "recovery" ? "recovery_code" : "auth_code";
    res.redirect(withQuery(flow.redirectTo, { [param]: code }));
});

// POST /api/auth/exchange { code } -> session (sau khi đăng nhập Google)
router.post("/exchange", async (req, res) => {
    const code = requireString(req.body?.code, "code", { max: 200 });
    const entry = takeSessionCode(code);
    if (!entry || entry.type !== "oauth") throw unauthorized("Mã đăng nhập không hợp lệ hoặc đã hết hạn.");
    res.json({ data: await sessionResponse(entry.session) });
});

// POST /api/auth/forgot-password { email, redirectTo? }
router.post("/forgot-password", async (req, res) => {
    const email = requireEmail(req.body?.email);
    const redirectTo = safeRedirect(req.body?.redirectTo, `${env.frontendUrl}/#forgot-password`);
    const flow = createFlow("recovery", { redirectTo });
    const { error } = await createPkceClient(flow.storage).auth.resetPasswordForEmail(email, {
        redirectTo: `${env.backendUrl}/api/auth/callback?flow=${flow.id}`,
    });
    if (error && (error.status === 429 || String(error.code).includes("rate_limit"))) {
        throw authError(error, "Không thể gửi email.");
    }
    if (error) console.warn("[forgot-password]", error.message);
    // Luôn trả về thành công để không lộ email nào đã đăng ký
    res.json({ data: { message: "Nếu email tồn tại, liên kết đặt lại mật khẩu đã được gửi." } });
});

// POST /api/auth/reset-password { code, password, confirmPassword? }
// `code` là recovery_code nhận được trên URL sau khi bấm link trong email.
router.post("/reset-password", async (req, res) => {
    const code = requireString(req.body?.code, "code", { max: 200 });
    const password = requirePassword(req.body?.password);
    if (req.body?.confirmPassword !== undefined && req.body.confirmPassword !== password) {
        throw badRequest("Mật khẩu xác nhận không khớp.", { field: "confirmPassword" });
    }
    const entry = takeSessionCode(code);
    if (!entry || entry.type !== "recovery") throw unauthorized("Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.");

    const client = createPublicClient();
    const { error: sessionError } = await client.auth.setSession({
        access_token: entry.session.access_token,
        refresh_token: entry.session.refresh_token,
    });
    if (sessionError) throw unauthorized("Liên kết đặt lại mật khẩu đã hết hạn.");
    const { error } = await client.auth.updateUser({ password });
    if (error) throw authError(error, "Không thể đặt lại mật khẩu.");
    await client.auth.signOut({ scope: "global" });
    res.json({ data: { message: "Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại." } });
});

// POST /api/auth/change-password { currentPassword, newPassword, confirmPassword? }
router.post("/change-password", requireAuth, async (req, res) => {
    const newPassword = requirePassword(req.body?.newPassword, "newPassword");
    if (req.body?.confirmPassword !== undefined && req.body.confirmPassword !== newPassword) {
        throw badRequest("Mật khẩu xác nhận không khớp.", { field: "confirmPassword" });
    }
    const email = req.auth.user.email;
    const isPasswordAccount = (req.auth.user.identities ?? []).some((identity) => identity.provider === "email");

    let client;
    if (isPasswordAccount) {
        if (typeof req.body?.currentPassword !== "string" || !req.body.currentPassword) {
            throw badRequest("Vui lòng nhập mật khẩu hiện tại.", { field: "currentPassword" });
        }
        client = createPublicClient();
        const { error } = await client.auth.signInWithPassword({ email, password: req.body.currentPassword });
        if (error) throw badRequest("Mật khẩu hiện tại không đúng.", { field: "currentPassword" });
    } else {
        // Tài khoản Google chưa có mật khẩu: cho phép đặt mật khẩu bằng refresh token hiện tại
        const refreshToken = requireString(req.body?.refreshToken, "refreshToken", { max: 4000 });
        client = createPublicClient();
        const { error } = await client.auth.setSession({ access_token: req.auth.token, refresh_token: refreshToken });
        if (error) throw unauthorized();
    }

    const { error } = await client.auth.updateUser({ password: newPassword });
    if (error) throw authError(error, "Không thể đổi mật khẩu.");
    if (isPasswordAccount) await client.auth.signOut({ scope: "local" });
    res.json({ data: { message: "Đổi mật khẩu thành công." } });
});

module.exports = router;
