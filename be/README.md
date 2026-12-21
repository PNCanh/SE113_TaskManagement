# Task Management API

Express 5 + Supabase (Auth + Postgres). BE gọi Supabase **dưới danh nghĩa người dùng** (access token của họ), nên mọi truy vấn đều đi qua RLS trong database. Chỉ cần URL + publishable key; secret key là tùy chọn.

## Cài đặt & chạy

1. **Chạy migration** (xóa và tạo lại toàn bộ table trong schema `public`):
   Supabase Dashboard → SQL Editor → dán nội dung
   [`supabase/migrations/20261216170000_reset_task_management_schema.sql`](../supabase/migrations/20261216170000_reset_task_management_schema.sql) → Run.
2. **Cấp quyền admin** cho một tài khoản (sau khi tài khoản đó đăng ký):
   ```sql
   update public.profiles set system_role = 'admin' where lower(email) = lower('ban@example.com');
   ```
3. **Cấu hình Supabase Auth** (Dashboard → Authentication):
   - URL Configuration → Redirect URLs: thêm `http://localhost:3000/**`
   - Providers → Google: bật và nhập Client ID/Secret của Google Cloud.
4. **Biến môi trường**: không bắt buộc — mặc định BE dùng Supabase project chung của nhóm (xem [`src/config/env.js`](src/config/env.js)). Muốn ghi đè thì tạo `.env` ở thư mục gốc repo theo [`.env.example`](../.env.example). Không tạo `be/.env` — repo chỉ dùng một file `.env` ở gốc.
5. ```bash
   cd be
   npm install
   npm run dev      # http://localhost:3000
   ```

## Quy ước

- Header xác thực: `Authorization: Bearer <accessToken>`.
- Thành công: `{ "data": ..., "meta"?: ... }`. Lỗi: `{ "error": { "code", "message", "details"? } }`.
- Trường trả về theo dạng FE đang dùng (camelCase, nhãn tiếng Việt). Đầu vào nhận cả nhãn tiếng Việt lẫn mã:

| Trường | Nhãn | Mã |
|---|---|---|
| Task status | Cần làm / Đang làm / Bị chặn / Hoàn thành | `todo` / `in_progress` / `blocked` / `done` |
| Task priority | Thấp / Trung bình / Cao / Khẩn cấp | `low` / `medium` / `high` / `urgent` |
| System role | User / Admin | `user` / `admin` |
| Account status | Hoạt động / Đã khóa / Đã xóa | `active` / `banned` / `deleted` |
| Project role | Chủ dự án / Quản lý / Thành viên / Người xem | `owner` / `admin` / `member` / `viewer` |

Ngày dùng dạng `YYYY-MM-DD`.

## Quyền trong project

| Thao tác | owner | admin | member | viewer |
|---|:-:|:-:|:-:|:-:|
| Xem project, task, thành viên, title flag | ✓ | ✓ | ✓ | ✓ |
| Tạo / sửa task, checklist; bật/tắt, sửa title flag | ✓ | ✓ | ✓ | |
| Xóa task | ✓ | ✓ | task mình tạo | |
| Sửa / lưu trữ project, quản lý thành viên, tạo/xóa title flag | ✓ | ✓ | | |
| Xóa project | ✓ | | | |

Admin hệ thống (`system_role = admin`) có toàn quyền trên mọi project.

## Endpoint

### Auth — `/api/auth`
| Method | Path | Body / Query | Ghi chú |
|---|---|---|---|
| POST | `/register` | `fullName, email, password, confirmPassword?` | Trả `needsEmailConfirmation` nếu Supabase bật xác thực email |
| POST | `/login` | `email, password` | Trả `{ user, session: { accessToken, refreshToken, expiresAt } }` |
| POST | `/refresh` | `refreshToken` | Lấy access token mới |
| POST | `/logout` 🔒 | `refreshToken?` | Thu hồi refresh token |
| GET | `/google` | `?redirectTo=<url FE>&redirect=1?` | Trả `{ url }` (hoặc 302 nếu `redirect=1`) |
| GET | `/callback` | (Supabase gọi) | Chuyển về FE kèm `?auth_code=` / `?recovery_code=` / `?auth_error=` |
| POST | `/exchange` | `code` | Đổi `auth_code` (Google) lấy session |
| POST | `/forgot-password` | `email, redirectTo?` | Gửi email đặt lại mật khẩu |
| POST | `/reset-password` | `code, password, confirmPassword?` | `code` = `recovery_code` trên URL sau khi bấm link email |
| POST | `/change-password` 🔒 | `currentPassword, newPassword, confirmPassword?` | Tài khoản Google chưa có mật khẩu: gửi `refreshToken` thay cho `currentPassword` |

Luồng Google: FE gọi `GET /api/auth/google?redirectTo=http://localhost:5173/#home` → chuyển trình duyệt tới `url` → sau khi đăng nhập, trình duyệt quay về `http://localhost:5173/?auth_code=XYZ#home` → FE gọi `POST /api/auth/exchange { code: "XYZ" }`.

Luồng quên mật khẩu: `POST /forgot-password` → người dùng bấm link email → về `http://localhost:5173/?recovery_code=XYZ#forgot-password` → FE gọi `POST /reset-password { code, password }`.

### Cá nhân — `/api/me` 🔒
| Method | Path | Body |
|---|---|---|
| GET | `/` | |
| PATCH | `/` | `fullName?, avatarUrl?, notifyInApp?, notifyEmail?` |

### Tìm người dùng — `/api/users` 🔒
| GET | `/search?q=<email hoặc tên>&projectId=?&limit=?` | `projectId` để loại người đã là thành viên |
|---|---|---|

### Tìm kiếm toàn cục — `/api/search` 🔒
| GET | `/?q=<từ khóa>&limit=5` | Trả `{ projects, tasks, users }`: dự án (tên/mô tả) và công việc (tên) trong các dự án mình tham gia, người dùng (tên/email) |
|---|---|---|

### Project — `/api/projects` 🔒
| Method | Path | Body / Query |
|---|---|---|
| GET | `/` | `?archived=false\|true\|all&q=&scope=all` (scope=all chỉ admin) |
| POST | `/` | `title, description, startDate?, endDate?, members?: [userId\|email]` |
| GET | `/:projectId` | Chi tiết + `tasks` + `permissions` |
| PATCH | `/:projectId` | `title?, description?, startDate?, endDate?, archived?` |
| POST | `/:projectId/archive`, `/:projectId/unarchive` | |
| DELETE | `/:projectId` | |
| GET | `/:projectId/members` | |
| POST | `/:projectId/members` | `userId \| email, role?` |
| PATCH | `/:projectId/members/:userId` | `role` |
| DELETE | `/:projectId/members/:userId` | Quản lý xóa người khác, hoặc tự rời dự án |
| GET | `/:projectId/tasks` | |
| POST | `/:projectId/tasks` | `title, description?, status?, priority?, dueDate?, assigneeIds?: [userId\|email], todos?: [string], titleFlagId?` (flag phải thuộc dự án và đang bật) |

### Task — `/api/tasks` 🔒
| Method | Path | Body / Query |
|---|---|---|
| GET | `/` | `?projectId=&status=&priority=&assigneeId=&mine=true&due=overdue\|today\|upcoming&q=&sort=due\|priority\|status\|created&page=&pageSize=&includeArchived=true` |
| GET | `/:taskId` | Chi tiết + `permissions` |
| PATCH | `/:taskId` | `title?, description?, status?, priority?, dueDate?, assigneeIds?, titleFlagId?` (null = gỡ flag; chỉ chọn mới flag đang bật, flag đã gắn sẵn thì giữ được dù đã tắt / đã xóa) |
| DELETE | `/:taskId` | |
| POST | `/:taskId/todos` | `content` |
| PATCH | `/:taskId/todos/:todoId` | `content?, isDone?, position?` |
| DELETE | `/:taskId/todos/:todoId` | |

### Title flag — `/api/projects/:projectId/title-flags` 🔒
| Method | Path | Body |
|---|---|---|
| GET | `/` , `/:flag` | `:flag` là id hoặc key |
| POST | `/` | `name, description?, enabled?, key?` (key không hiển thị trên UI; bỏ trống thì tự sinh từ name) |
| PATCH | `/:flag` | `enabled?, name?, description?` |
| DELETE | `/:flag` | Xóa mềm: flag ẩn khỏi danh sách, công việc đang gắn flag vẫn giữ nguyên (`titleFlag.deleted = true`) |

### Thông báo — `/api/notifications` 🔒
| Method | Path | Ghi chú |
|---|---|---|
| GET | `/?unread=true&type=&page=&pageSize=` | `meta.unreadCount` |
| GET | `/unread-count` | |
| PATCH | `/:id/read` | body `{ read: false }` để đánh dấu chưa đọc |
| POST | `/read-all` | |
| DELETE | `/:id` | |

Loại thông báo: `task_assigned`, `task_unassigned`, `task_updated`, `task_status_changed`, `task_deleted` (trigger trong DB, tạo ngay khi task thay đổi) và `task_due_soon` (hạn ≤ 1 ngày), `task_overdue` (trễ hạn). Thông báo deadline được sinh khi người dùng mở danh sách thông báo (tối đa 5 phút/lần), mỗi giờ nếu project bật `pg_cron`, hoặc định kỳ bởi BE nếu có `SUPABASE_SECRET_KEY`.

### Quản trị — `/api/admin` 🔒 (chỉ admin hệ thống)
| Method | Path | Body / Query |
|---|---|---|
| GET | `/users` | `?q=&role=&status=&page=&pageSize=` |
| GET | `/users/:id` | |
| POST | `/users` | `fullName, email, role?, password?` |
| PATCH | `/users/:id` | `fullName?, role?, status?, statusReason?` |
| DELETE | `/users/:id` | Xóa mềm (`status = deleted`) |

Không có secret key, tài khoản do admin tạo đi qua luồng đăng ký thường (người dùng phải xác thực email), và việc khóa tài khoản được BE + RLS chặn chứ không thu hồi phiên trong Supabase Auth.
