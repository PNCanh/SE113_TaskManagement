const path = require("path");
const dotenv = require("dotenv");

// File .env ở thư mục gốc là TÙY CHỌN: clone về chạy được ngay nhờ các giá trị mặc định bên dưới.
// Có .env thì nó ghi đè mặc định; biến đã có sẵn trong môi trường (vd. trên Vercel) không bị ghi đè.
dotenv.config({ path: path.resolve(__dirname, "../../../.env"), quiet: true });

// Supabase project dùng chung của nhóm. URL và publishable key là thông tin công khai
// (quyền truy cập do RLS trong database kiểm soát), nên được phép commit.
// KHÔNG bao giờ đặt SUPABASE_SECRET_KEY ở đây.
const DEFAULT_SUPABASE_URL = "https://sknmebwsdxqqoarnkzej.supabase.co";
const DEFAULT_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_JOGkXDEmgSuFo6QiuUn5Hw_rw3UobMU";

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
    ) || DEFAULT_SUPABASE_URL,
    supabaseKey: first(
        "SUPABASE_PUBLISHABLE_KEY",
        "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
        "VITE_SUPABASE_PUBLISHABLE_KEY",
        "SUPABASE_ANON_KEY",
        "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    ) || DEFAULT_SUPABASE_PUBLISHABLE_KEY,
    // Không bắt buộc. Có thì admin tạo/khóa tài khoản trực tiếp trong Supabase Auth.
    supabaseSecretKey: first("SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY"),
    frontendUrl: first("FRONTEND_URL") || "http://localhost:5173",
    backendUrl: first("BACKEND_URL") || `http://localhost:${PORT}`,
    corsOrigins: (first("CORS_ORIGINS") || first("FRONTEND_URL") || "http://localhost:5173")
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
    deadlineScanMinutes: Number(first("DEADLINE_SCAN_MINUTES") || 30),
};

module.exports = env;
