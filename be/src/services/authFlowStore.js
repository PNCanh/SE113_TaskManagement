const crypto = require("crypto");

// Lưu tạm trong RAM (đủ cho 1 instance BE). Khi scale nhiều instance
// cần chuyển sang Redis / bảng DB.
const FLOW_TTL_MS = 10 * 60 * 1000; // luồng OAuth / email khôi phục chờ callback
const CODE_TTL_MS = 2 * 60 * 1000; // mã đổi lấy session sau callback

const flows = new Map();
const sessionCodes = new Map();

const randomId = () => crypto.randomBytes(24).toString("base64url");

/** Storage tương thích supabase-js để giữ code_verifier của PKCE. */
function createMemoryStorage() {
    const items = new Map();
    return {
        getItem: (key) => (items.has(key) ? items.get(key) : null),
        setItem: (key, value) => void items.set(key, value),
        removeItem: (key) => void items.delete(key),
    };
}

function createFlow(type, extra = {}) {
    const id = randomId();
    const flow = { id, type, storage: createMemoryStorage(), expiresAt: Date.now() + FLOW_TTL_MS, ...extra };
    flows.set(id, flow);
    return flow;
}

function takeFlow(id) {
    const flow = flows.get(id);
    flows.delete(id);
    if (!flow || flow.expiresAt < Date.now()) return null;
    return flow;
}

/** Cấp mã dùng 1 lần để FE đổi lấy session (tránh đưa token lên URL). */
function issueSessionCode(payload) {
    const code = randomId();
    sessionCodes.set(code, { ...payload, expiresAt: Date.now() + CODE_TTL_MS });
    return code;
}

function takeSessionCode(code) {
    const entry = sessionCodes.get(code);
    sessionCodes.delete(code);
    if (!entry || entry.expiresAt < Date.now()) return null;
    return entry;
}

setInterval(() => {
    const now = Date.now();
    for (const [key, value] of flows) if (value.expiresAt < now) flows.delete(key);
    for (const [key, value] of sessionCodes) if (value.expiresAt < now) sessionCodes.delete(key);
}, 60 * 1000).unref();

module.exports = { createFlow, takeFlow, issueSessionCode, takeSessionCode };
