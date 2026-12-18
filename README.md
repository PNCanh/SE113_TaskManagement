# TaskFlow — Quản lý công việc & dự án

## 1. Giới thiệu

TaskFlow là ứng dụng web quản lý dự án và công việc theo nhóm.

**Tính năng chính**

- Đăng ký / đăng nhập bằng email hoặc Google, quên mật khẩu, đổi mật khẩu.
- Dự án: tạo, lưu trữ, mời thành viên với vai trò Chủ dự án / Quản lý / Thành viên / Người xem.
- Công việc: trạng thái, độ ưu tiên, hạn chót, người thực hiện, checklist; xem dạng bảng hoặc Kanban.
- Feature flag theo dự án, gắn vào công việc.
- Thông báo (giao việc, sắp đến hạn…), tìm kiếm toàn cục, dashboard tổng quan.
- Trang quản trị: quản lý người dùng, khóa / mở khóa tài khoản.

**Kiến trúc**

| Thư mục                                        | Nội dung                                                                                                  |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| [`fe/`](fe/)                                   | Frontend — React 19 + Vite + Tailwind CSS, chạy ở `http://localhost:5173`                                 |
| [`be/`](be/)                                   | Backend — Node.js (Express 5), chạy ở `http://localhost:3000`. Tài liệu API: [be/README.md](be/README.md) |
| [`supabase/migrations/`](supabase/migrations/) | Schema Postgres + RLS cho Supabase                                                                        |

FE chỉ gọi BE; BE gọi Supabase (Auth + Postgres) bằng access token của người dùng, nên mọi quyền đều được RLS trong database kiểm tra.

## 2. Khởi động lần đầu

### Yêu cầu

- Node.js ≥ 20
- Một project [Supabase](https://supabase.com) (URL, publishable key, secret key)
- (Tùy chọn) OAuth client của Google Cloud để đăng nhập Google

### Bước 1 — Cài thư viện

```bash
cd be && npm install
cd ../fe && npm install
```

### Bước 2 — Biến môi trường

Sao chép file mẫu rồi điền giá trị (các file `.env` đã được gitignore):

```bash
cp be/.env.example be/.env
cp fe/.env.example fe/.env
```

| File      | Biến bắt buộc                                                     | Lấy ở đâu                                            |
| --------- | ----------------------------------------------------------------- | ---------------------------------------------------- |
| `be/.env` | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` | Supabase Dashboard → **Project Settings → API Keys** |
| `fe/.env` | `VITE_API_URL` (mặc định `http://localhost:3000`)                 | URL của BE                                           |

Mô tả các biến tùy chọn nằm ngay trong [be/.env.example](be/.env.example) và [fe/.env.example](fe/.env.example).

> `SUPABASE_SECRET_KEY` chỉ dùng ở BE — tuyệt đối không đưa vào FE hay commit lên git.

### Bước 3 — Tạo database

Supabase Dashboard → **SQL Editor**, chạy lần lượt từng file (dán toàn bộ nội dung → **Run**):

1. [`supabase/migrations/20261216170000_reset_task_management_schema.sql`](supabase/migrations/20261216170000_reset_task_management_schema.sql) — tạo lại toàn bộ schema `public` (**xóa dữ liệu cũ**).
2. [`supabase/migrations/20261218090000_task_feature_flag.sql`](supabase/migrations/20261218090000_task_feature_flag.sql) — gắn feature flag vào công việc.

Nên bật extension **pg_cron** (Database → Extensions) **trước** khi chạy file 1 để database tự sinh thông báo sắp đến hạn mỗi giờ.

### Bước 4 — Cấu hình Supabase Auth

Dashboard → **Authentication → URL Configuration**:

- **Site URL**: `http://localhost:5173`
- **Redirect URLs**: thêm `http://localhost:3000/**` và `http://localhost:5173/**`

Đăng nhập Google (tùy chọn): **Authentication → Sign In / Providers → Google** → bật và nhập Client ID / Client Secret. Trong Google Cloud Console, thêm Authorized redirect URI `https://<project-ref>.supabase.co/auth/v1/callback`.

### Bước 5 — Tạo tài khoản admin

```bash
cd be
node scripts/create-admin.js admin@taskflow.local "Quản trị viên" 12345678
```

Script cần `SUPABASE_SECRET_KEY`. Nếu email đã tồn tại, script chỉ nâng quyền admin (không đổi mật khẩu). Có thể thay email / mật khẩu tùy ý.

## 3. Khởi động dự án

Mở 2 terminal:

```bash
# Terminal 1 — backend
cd be
npm run dev        # http://localhost:3000  (kiểm tra: http://localhost:3000/health)

# Terminal 2 — frontend
cd fe
npm run dev        # http://localhost:5173
```

Mở `http://localhost:5173` và đăng nhập bằng tài khoản admin mẫu bên dưới, hoặc đăng ký tài khoản mới (Supabase gửi email xác thực, trừ khi tắt _Confirm email_).

Lệnh khác:

| Thư mục | Lệnh            | Mục đích                                    |
| ------- | --------------- | ------------------------------------------- |
| `fe`    | `npm run build` | Kiểm tra kiểu TypeScript + build production |
| `fe`    | `npm run lint`  | Lint mã nguồn FE                            |
| `be`    | `npm run check` | Kiểm tra cú pháp + nạp được app BE          |
| `be`    | `npm start`     | Chạy BE không có auto-reload                |

## 4. Tài khoản admin mẫu

| Email                  | Mật khẩu   | Vai trò        |
| ---------------------- | ---------- | -------------- |
| `admin@taskflow.local` | `12345678` | Admin hệ thống |

Tài khoản này đã có sẵn trên database Supabase của nhóm. Khi dùng project Supabase mới, tạo lại bằng script ở [Bước 5](#bước-5--tạo-tài-khoản-admin).

> Đây là tài khoản dùng để demo / chấm bài. Bản triển khai thật nên đổi mật khẩu.

## Triển khai (Vercel)

Hai project Vercel riêng:

| Project                       | Root Directory | Biến môi trường                                                                                                       |
| ----------------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------- |
| FE `se113_taskmanagement`     | `fe`           | `VITE_API_URL` = URL của BE                                                                                           |
| BE `se113-taskmanagement-api` | `be`           | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `AUTH_FLOW_SECRET`, `FRONTEND_URL`, `CORS_ORIGINS` |

BE chạy dạng serverless qua [be/api/index.js](be/api/index.js) + [be/vercel.json](be/vercel.json). Nhớ thêm `https://<domain-BE>/**` vào Redirect URLs của Supabase.
