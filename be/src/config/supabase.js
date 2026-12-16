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

/**
 * Client cho luồng PKCE (Google OAuth, email khôi phục mật khẩu).
 * `storage` lưu code_verifier giữa bước tạo URL và bước callback.
 * Phải bật persistSession: khi tắt, auth-js bỏ qua `storage` được truyền vào
 * và dùng bộ nhớ riêng của từng client -> bước callback không tìm thấy verifier.
 * `storage` là object trong RAM của từng flow nên không lưu gì ra ngoài.
 */
function createPkceClient(storage) {
    return createClient(env.supabaseUrl, env.supabaseKey, {
        auth: { ...baseAuth, persistSession: true, flowType: "pkce", storage },
    });
}

/** Client quản trị (tùy chọn) khi có SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY. */
const adminClient = env.supabaseSecretKey
    ? createClient(env.supabaseUrl, env.supabaseSecretKey, { auth: baseAuth })
    : null;

module.exports = {
    createPublicClient,
    createUserClient,
    createPkceClient,
    adminClient,
};
