# TaskFlow — Quản lý công việc & dự án

| Thư mục                                        | Nội dung                                                                                        |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| [`fe/`](fe/)                                   | React 19 + Vite + Tailwind, chạy ở `http://localhost:5173`                                      |
| [`be/`](be/)                                   | Node.js (Express 5), chạy ở `http://localhost:3000`. Tài liệu API: [be/README.md](be/README.md) |
| [`supabase/migrations/`](supabase/migrations/) | Schema Postgres + RLS cho Supabase                                                              |

FE chỉ gọi BE; BE gọi Supabase (Auth + Postgres) bằng access token của người dùng, nên mọi quyền đều được RLS trong database kiểm tra.

## Yêu cầu

- Node.js ≥ 20
- Một project Supabase (URL + publishable key)
- (Tùy chọn) OAuth client của Google Cloud để đăng nhập Google

## Cài đặt lần đầu

### 1. Biến môi trường

Repo chỉ dùng **một file `.env` ở thư mục gốc** (đã được gitignore), dùng chung cho cả BE và FE. Không tạo `be/.env` hay `fe/.env*`.

```bash
cp .env.example .env
```

Rồi điền ít nhất:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxx
```

Các biến tùy chọn khác (cổng, URL FE, secret key...) xem [.env.example](.env.example). FE (Vite, `envDir: '..'`) chỉ đọc biến có tiền tố `VITE_`; mặc định FE gọi `http://localhost:3000`, muốn đổi thì đặt `VITE_API_URL=http://...` trong `.env` gốc.

### 2. Database

Supabase Dashboard → **SQL Editor** → dán toàn bộ
[`supabase/migrations/20261216170000_reset_task_management_schema.sql`](supabase/migrations/20261216170000_reset_task_management_schema.sql) → **Run**.

### 3. Cấu hình Supabase Auth

Dashboard → **Authentication → URL Configuration**:

- **Site URL**: `http://localhost:5173`
- **Redirect URLs**: thêm `http://localhost:3000/**` và `http://localhost:5173/**`

### 4. Cài thư viện

```bash
cd be && npm install
cd ../fe && npm install
```

## Chạy ứng dụng

Mở 2 terminal:

```bash
# Terminal 1 — backend
cd be
npm run dev        # http://localhost:3000  (kiểm tra: http://localhost:3000/health)

# Terminal 2 — frontend
cd fe
npm run dev        # http://localhost:5173
```

Mở `http://localhost:5173`, đăng ký tài khoản (Supabase sẽ gửi email xác thực, trừ khi tắt _Confirm email_) hoặc đăng nhập bằng Google.

### Cấp quyền admin

Tài khảon admin
admin@taskflow.local
12345678
