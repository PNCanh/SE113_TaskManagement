// Biến môi trường giả cho unit test: be/src/config/env.js bắt buộc có SUPABASE_URL / KEY.
// Đặt trước khi dotenv đọc .env thật (dotenv không ghi đè biến đã có) ⇒ unit test không bao giờ
// dùng thông tin Supabase thật. Module config/supabase cũng luôn được giả lập trong từng file test.
process.env.SUPABASE_URL = "http://supabase.unit.test";
process.env.SUPABASE_PUBLISHABLE_KEY = "unit-test-publishable-key";
process.env.SUPABASE_SECRET_KEY = "";
process.env.SUPABASE_SERVICE_ROLE_KEY = "";
process.env.CORS_ORIGINS = "http://localhost:5180";
process.env.FRONTEND_URL = "http://localhost:5180";
process.env.DEADLINE_SCAN_MINUTES = "0";
