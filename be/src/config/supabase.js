const { createClient } = require("@supabase/supabase-js");
const env = require("./env");

const baseAuth = {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
};

/**
 * Client không gắn session, dùng cho các thao tác auth (đăng nhập, đăng ký...).
 * Tạo mới mỗi lần để session của request này không lẫn sang request khác.
 */
function createPublicClient(options = {}) {
    return createClient(env.supabaseUrl, env.supabaseKey, {
        auth: { ...baseAuth, ...options.auth },
    });
}

/**
 * Client chạy dưới danh nghĩa người dùng: mọi truy vấn đi qua RLS của Supabase.
 */
function createUserClient(accessToken) {
    return createClient(env.supabaseUrl, env.supabaseKey, {
        auth: baseAuth,
        global: { headers: { Authorization: `Bearer ${accessToken}` } },
    });
}

const authUrl = `${env.supabaseUrl.replace(/\/$/, "")}/auth/v1`;

/** Gọi trực tiếp REST của Supabase Auth; ném lỗi dạng AuthError của supabase-js. */
async function authRequest(path, { query = {}, body } = {}) {
    const url = new URL(`${authUrl}${path}`);
    for (const [name, value] of Object.entries(query)) url.searchParams.set(name, value);
    const res = await fetch(url, {
        method: "POST",
        headers: { apikey: env.supabaseKey, "Content-Type": "application/json" },
        body: JSON.stringify(body ?? {}),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        const error = new Error(data.msg || data.error_description || data.message || `HTTP ${res.status}`);
        error.status = res.status;
        error.code = data.error_code || data.error || "";
        return { data: null, error };
    }
    return { data, error: null };
}

/**
 * Luồng PKCE chạy stateless (không lưu code_verifier trong client): BE tự tạo
 * verifier/challenge (xem services/authFlowStore.js) và gọi Supabase Auth qua REST.
 */
const pkceAuth = {
    /** URL đăng nhập OAuth (Google...) để chuyển trình duyệt tới. */
    oauthUrl(provider, { redirectTo, challenge, queryParams = {} }) {
        const url = new URL(`${authUrl}/authorize`);
        url.searchParams.set("provider", provider);
        url.searchParams.set("redirect_to", redirectTo);
        url.searchParams.set("code_challenge", challenge);
        url.searchParams.set("code_challenge_method", "s256");
        for (const [name, value] of Object.entries(queryParams)) url.searchParams.set(name, value);
        return url.toString();
    },
    /** Gửi email khôi phục mật khẩu. */
    recover(email, { redirectTo, challenge }) {
        return authRequest("/recover", {
            query: { redirect_to: redirectTo },
            body: { email, code_challenge: challenge, code_challenge_method: "s256" },
        });
    },
    /** Đổi auth code (từ callback) + verifier lấy session. */
    exchange(authCode, verifier) {
        return authRequest("/token", { query: { grant_type: "pkce" }, body: { auth_code: authCode, code_verifier: verifier } });
    },
};

/** Client quản trị (tùy chọn) khi có SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY. */
const adminClient = env.supabaseSecretKey
    ? createClient(env.supabaseUrl, env.supabaseSecretKey, { auth: baseAuth })
    : null;

module.exports = {
    createPublicClient,
    createUserClient,
    pkceAuth,
    adminClient,
};
