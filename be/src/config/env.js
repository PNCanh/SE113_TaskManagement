const path = require("path");
const dotenv = require("dotenv");

// Ưu tiên be/.env, sau đó dùng .env ở thư mục gốc repo (dùng chung với FE).
dotenv.config({ path: path.resolve(__dirname, "../../.env"), quiet: true });
dotenv.config({ path: path.resolve(__dirname, "../../../.env"), quiet: true });

const first = (...names) => {
    for (const name of names) {
        const value = process.env[name];
        if (value && value.trim()) return value.trim();
    }
    return undefined;
};

const PORT = Number(first("PORT") || 3000);

const env = {
    port: PORT,
    supabaseUrl: first(
        "SUPABASE_URL",
        "NEXT_PUBLIC_SUPABASE_URL",
        "VITE_SUPABASE_URL",
    ),
    supabaseKey: first(
        "SUPABASE_PUBLISHABLE_KEY",
        "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
        "VITE_SUPABASE_PUBLISHABLE_KEY",
        "SUPABASE_ANON_KEY",
        "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    ),
    // Không bắt buộc. Có thì admin tạo/khóa tài khoản trực tiếp trong Supabase Auth.
    supabaseSecretKey: first("SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY"),
    frontendUrl: first("FRONTEND_URL") || "http://localhost:5173",
    // Trên Vercel tự lấy domain production nếu không đặt BACKEND_URL.
    backendUrl: (
        first("BACKEND_URL") ||
        (first("VERCEL_PROJECT_PRODUCTION_URL") && `https://${first("VERCEL_PROJECT_PRODUCTION_URL")}`) ||
        `http://localhost:${PORT}`
    ).replace(/\/$/, ""),
    // Khóa mã hóa trạng thái luồng OAuth / khôi phục mật khẩu (bắt buộc khi chạy serverless
    // nếu không có SUPABASE_SECRET_KEY).
    authFlowSecret: first("AUTH_FLOW_SECRET"),
    corsOrigins: (first("CORS_ORIGINS") || first("FRONTEND_URL") || "http://localhost:5173")
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
    deadlineScanMinutes: Number(first("DEADLINE_SCAN_MINUTES") || 30),
};

const missing = [];
if (!env.supabaseUrl) missing.push("SUPABASE_URL (hoặc NEXT_PUBLIC_SUPABASE_URL)");
if (!env.supabaseKey) missing.push("SUPABASE_PUBLISHABLE_KEY (hoặc NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)");
if (missing.length) {
    throw new Error(`Thiếu biến môi trường: ${missing.join(", ")}`);
}

module.exports = env;
