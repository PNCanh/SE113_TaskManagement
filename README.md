# TaskFlow — Quản lý công việc & dự án

| Thư mục                                        | Nội dung                                                                                        |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| [`fe/`](fe/)                                   | React 19 + Vite + Tailwind, chạy ở `http://localhost:5173`                                      |
| [`be/`](be/)                                   | Node.js (Express 5), chạy ở `http://localhost:3000`. Tài liệu API: [be/README.md](be/README.md) |
| [`supabase/migrations/`](supabase/migrations/) | Schema Postgres + RLS cho Supabase                                                              |

FE chỉ gọi BE; BE gọi Supabase (Auth + Postgres) bằng access token của người dùng, nên mọi quyền đều được RLS trong database kiểm tra.

## Yêu cầu

- Node.js ≥ 20

## Chạy nhanh (không cần cấu hình)

```bash
git clone <repo-url>
cd SE113_TaskManagement
npm install        # cài luôn thư viện cho be/ và fe/
npm run dev        # chạy BE (http://localhost:3000) + FE (http://localhost:5173)
```

Mở `http://localhost:5173`, đăng ký tài khoản (Supabase sẽ gửi email xác thực) hoặc đăng nhập bằng tài khoản admin bên dưới.

Muốn chạy riêng từng phần: `npm run dev:be` / `npm run dev:fe` (hoặc `cd be && npm run dev`, `cd fe && npm run dev` như trước).

Không cần file `.env`: BE mặc định kết nối tới **Supabase project dùng chung của nhóm** (URL + publishable key là thông tin công khai, đặt trong [be/src/config/env.js](be/src/config/env.js); quyền truy cập do RLS trong database kiểm soát). Database và Supabase Auth của project này đã được cấu hình sẵn cho `localhost:3000` / `localhost:5173`.

## Tùy chọn: ghi đè cấu hình

Chỉ cần khi muốn đổi cổng, trỏ sang project Supabase khác, hoặc bật các tính năng cần secret key. Repo dùng **một file `.env` ở thư mục gốc** (đã gitignore), dùng chung cho BE và FE:

```bash
cp .env.example .env
```

Các biến có thể đặt xem [.env.example](.env.example). Lưu ý:

- `SUPABASE_SECRET_KEY` **không** có trong repo. Thiếu nó app vẫn chạy bình thường; chỉ các tính năng admin tạo tài khoản đã kích hoạt / khóa tài khoản trong Supabase Auth và việc BE tự quét deadline cho mọi người bị giới hạn. Ai cần thì xin key từ nhóm và đặt vào `.env`.
- FE (Vite, `envDir: '..'`) chỉ đọc biến có tiền tố `VITE_`; mặc định FE gọi `http://localhost:3000`, muốn đổi thì đặt `VITE_API_URL=...`.

### Dùng project Supabase riêng

1. Đặt `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` trong `.env`.
2. Supabase Dashboard → **SQL Editor** → dán toàn bộ [`supabase/migrations/20261216170000_reset_task_management_schema.sql`](supabase/migrations/20261216170000_reset_task_management_schema.sql) → **Run**.
3. **Authentication → URL Configuration**: Site URL `http://localhost:5173`; Redirect URLs thêm `http://localhost:3000/**` và `http://localhost:5173/**`.

## Tài khoản admin

- Email: `admin@taskflow.local`
- Mật khẩu: `12345678`
