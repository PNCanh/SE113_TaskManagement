# TaskFlow — Frontend

React 19 + Vite + Tailwind CSS. Hướng dẫn cài đặt và chạy toàn bộ hệ thống: [README ở thư mục gốc](../README.md).

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # kiểm tra kiểu + build production
npm run lint
```

- Gọi backend tại `VITE_API_URL` (mặc định `http://localhost:3000`).
- `src/shared/api/`: client gọi API (tự gắn token, tự refresh khi hết hạn) và các hàm theo từng nhóm endpoint.
- `src/shared/auth/session.ts`: lưu phiên đăng nhập (localStorage khi chọn *Ghi nhớ đăng nhập*, ngược lại sessionStorage).
- `src/modules/*`: các màn hình theo tính năng (auth, dashboard, projects, tasks, notifications, settings, users).
