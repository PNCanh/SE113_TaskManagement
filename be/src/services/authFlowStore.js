const crypto = require("crypto");
const env = require("../config/env");

// Stateless: trạng thái của luồng OAuth / email khôi phục và mã đổi session được
// mã hóa (AES-256-GCM) vào chính token đặt trên URL, nên không cần RAM / Redis.
// Chạy được trên serverless (Vercel), nơi mỗi request có thể rơi vào instance khác.
const FLOW_TTL_MS = 10 * 60 * 1000; // luồng OAuth / email khôi phục chờ callback
const CODE_TTL_MS = 2 * 60 * 1000; // mã đổi lấy session sau callback

const sha256 = (value) => crypto.createHash("sha256").update(value).digest();

const key = (() => {
    if (env.authFlowSecret) return sha256(`auth-flow:${env.authFlowSecret}`);
    if (env.supabaseSecretKey) return sha256(`auth-flow:${env.supabaseSecretKey}`);
    // Chỉ ổn khi chạy 1 tiến trình (local). Trên serverless phải đặt AUTH_FLOW_SECRET.
    console.warn("[auth] Thiếu AUTH_FLOW_SECRET: dùng khóa ngẫu nhiên theo tiến trình.");
    return crypto.randomBytes(32);
})();

function seal(purpose, payload, ttlMs) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
    cipher.setAAD(Buffer.from(purpose));
    const body = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + ttlMs }));
    const encrypted = Buffer.concat([cipher.update(body), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
}

function unseal(purpose, token) {
    if (typeof token !== "string" || token.length > 4000) return null;
    try {
        const raw = Buffer.from(token, "base64url");
        const decipher = crypto.createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
        decipher.setAAD(Buffer.from(purpose));
        decipher.setAuthTag(raw.subarray(12, 28));
        const payload = JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString());
        return payload.exp >= Date.now() ? payload : null;
    } catch {
        return null;
    }
}

/** Tạo luồng PKCE mới: trả về token đặt vào URL callback và code_challenge gửi cho Supabase. */
function createFlow(type, { redirectTo }) {
    const verifier = crypto.randomBytes(48).toString("base64url");
    const challenge = sha256(verifier).toString("base64url");
    const id = seal("flow", { type, redirectTo, verifier }, FLOW_TTL_MS);
    return { id, type, redirectTo, challenge };
}

/** Đọc luồng từ token trên URL callback; null nếu sai / hết hạn. */
function takeFlow(id) {
    const flow = unseal("flow", id);
    return flow && { type: flow.type, redirectTo: flow.redirectTo, verifier: flow.verifier };
}

/**
 * Cấp mã ngắn hạn để FE đổi lấy session (tránh đưa access token lên URL).
 * Chỉ chứa refresh token đã mã hóa; khi đổi, BE làm mới session nên refresh token
 * này bị Supabase xoay vòng và không dùng lại được nữa.
 */
function issueSessionCode({ type, session }) {
    return seal("session", { type, refreshToken: session.refresh_token }, CODE_TTL_MS);
}

function takeSessionCode(code) {
    const entry = unseal("session", code);
    return entry && { type: entry.type, refreshToken: entry.refreshToken };
}

module.exports = { createFlow, takeFlow, issueSessionCode, takeSessionCode };
