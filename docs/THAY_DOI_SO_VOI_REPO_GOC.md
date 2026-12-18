# Thay đổi của TaskFlow so với repo gốc

**Mốc đối chiếu** `origin/main` tại commit `4b44ab2`, bản hợp nhất PR #4. Tài liệu ghi lại các thay đổi trong workspace từ ngày 17/12/2026 và kết quả rà soát frontend ngày 18/12/2026.

## Đăng nhập và tài khoản

| Hạng mục | Trước đây | Hiện tại |
| --- | --- | --- |
| Lỗi khi Google chuyển về TaskFlow | Callback có thể quay về `#home` và hiện lại form đăng nhập mà bỏ mất thông báo lỗi. | Form đăng nhập hiển thị lỗi callback ngay cả khi URL đích là trang cần đăng nhập. |
| Đăng nhập hoặc đăng ký bằng Google | Form email và nút Google dùng chung cờ chờ, nên form có thể hiện trạng thái gửi email khi người dùng chọn Google. | Chỉ thao tác được chọn đổi nhãn và hiện tiến trình. App cũng hiện trạng thái riêng trong lúc đổi mã Google lấy phiên TaskFlow. |
| Đặt lại mật khẩu và cài đặt tài khoản | Một số thao tác chỉ khóa nút hoặc chỉ đổi nhãn. | Thao tác đang chạy có chỉ báo chờ. Form đã gửi được khóa trong lúc đợi API. |

Tệp liên quan gồm [App.tsx](../fe/src/App.tsx), [Login.tsx](../fe/src/modules/auth/components/Login.tsx), [Register.tsx](../fe/src/modules/auth/components/Register.tsx), [GoogleAuthButton.tsx](../fe/src/shared/components/GoogleAuthButton.tsx), [ResetPassword.tsx](../fe/src/modules/auth/components/ResetPassword.tsx) và [AccountSettings.tsx](../fe/src/modules/settings/components/AccountSettings.tsx).

## Tải dữ liệu và thao tác trên giao diện

| Hạng mục | Thay đổi |
| --- | --- |
| Dashboard, dự án và thông báo | Phân biệt đang tải lần đầu, dữ liệu rỗng và tải thất bại. Một số màn hình có nút **Thử lại**. Dữ liệu đã hiển thị vẫn dùng được trong lúc thông báo cập nhật định kỳ. |
| Công việc và tìm kiếm | Khi đổi bộ lọc, trang hoặc từ khóa, giao diện báo đang chờ kết quả. Danh sách công việc bỏ qua phản hồi của yêu cầu cũ sau khi bộ lọc đã đổi. |
| Dự án, công việc và thành viên | Thêm phản hồi khi tạo, lưu, lưu trữ hoặc xóa dự án, đổi trạng thái công việc, sửa checklist và quản lý thành viên. Lỗi lưu trữ hoặc xóa dự án hiển thị dưới dạng lỗi. |
| Feature flag và quản trị người dùng | Có phản hồi khi tải danh sách và khi đang xử lý thao tác như thêm, đổi trạng thái hoặc xóa. |
| Đánh dấu thông báo đã đọc | Chỉ cập nhật trạng thái sau khi API thành công. Nếu yêu cầu thất bại, thông báo vẫn có thể được đánh dấu lại. Tạm khóa nút **Đánh dấu tất cả đã đọc** khi một yêu cầu đánh dấu riêng lẻ đang chạy. |

Các màn hình chính gồm [Home.tsx](../fe/src/modules/dashboard/Home.tsx), [ProjectDetail.tsx](../fe/src/modules/projects/components/ProjectDetail.tsx), [TaskManagement.tsx](../fe/src/modules/tasks/components/TaskManagement.tsx), [TaskDetailModal.tsx](../fe/src/modules/tasks/components/TaskDetailModal.tsx), [NotificationManagement.tsx](../fe/src/modules/notifications/components/NotificationManagement.tsx), [FeatureFlags.tsx](../fe/src/modules/projects/components/FeatureFlags.tsx) và [UserManagement.tsx](../fe/src/modules/users/components/UserManagement.tsx).

## Các lỗi đã sửa sau khi rà soát frontend

| Hạng mục | Thay đổi |
| --- | --- |
| Quản trị người dùng | Sau thao tác quản trị thành công, danh sách tải lại qua cùng luồng tìm kiếm với từ khóa hiện hành. Đổi từ khóa trong khi khóa tài khoản không còn khiến danh sách kẹt ở **Đang tìm…**. |
| Tìm kiếm toàn cục và tìm người dùng | Khi đổi từ khóa, kết quả cũ được ẩn ngay. Tìm kiếm toàn cục chỉ xử lý chọn bằng bàn phím khi có kết quả của từ khóa hiện tại. |
| Đánh dấu thông báo đã đọc | Sau khi API xác nhận, giao diện cập nhật trạng thái và làm mới danh sách. Phản hồi tải định kỳ cũ không thể ghi đè trạng thái đã đọc hoặc số chưa đọc. |
| Người phụ trách trong chi tiết công việc | Nếu tải thành viên thất bại, form báo lỗi và có nút **Thử lại**. Thử lại chỉ tải danh sách thành viên và giữ nội dung đang sửa cùng người đã được phân công. |
| Điều hướng trong `App.tsx` | React đọc route từ hash của URL. Khi thay thế mục hiện tại trong lịch sử, ứng dụng thông báo thay đổi route để React đồng bộ giao diện. |
| Ngày hiện tại trong `Home.tsx` | Nhãn ngày và các mốc hạn trên dashboard dùng chung ngày tham chiếu. Ngày này tự cập nhật vào nửa đêm theo giờ địa phương. |

## Thành phần dùng chung

- [LoadingIndicator.tsx](../fe/src/shared/components/LoadingIndicator.tsx) là tệp mới cung cấp spinner và nhãn tải dùng lại ở nhiều màn hình. Các vùng chờ dùng `role="status"` hoặc `aria-busy` khi phù hợp.
- [index.css](../fe/src/index.css) đặt `cursor: pointer` cho nút đang bật và `cursor: not-allowed` cho nút bị vô hiệu hóa.
- [Kế hoạch triển khai](superpowers/plans/2026-12-17-api-loading-and-button-cursors.md) ghi lại phạm vi công việc. Git cũng báo thư mục `.agents/` chưa được theo dõi. Đây là các tệp hỗ trợ agent trong workspace.

## Kiểm tra và phạm vi

- Diff của ứng dụng gồm 19 tệp frontend đã sửa và một thành phần frontend mới. Git không ghi nhận thay đổi ở backend, migration Supabase hoặc các tệp khai báo dependency.
- `npm run build` và `npm run lint` trong `fe/` cùng `git diff --check` ở thư mục gốc đều đạt. Lint báo 0 lỗi và 0 cảnh báo sau khi sửa điều hướng trong `App.tsx` và cách lấy ngày hiện tại trong `Home.tsx`.
- Đã kiểm tra trên Chrome với API giả lập. Danh sách quản trị kết thúc tải đúng từ khóa mới sau thao tác khóa tài khoản. Hai ô tìm kiếm ẩn kết quả cũ trong lúc chờ và hiển thị đúng kết quả hoặc lỗi. Một phản hồi tải thông báo đến muộn không hoàn tác thao tác đánh dấu một hoặc tất cả đã đọc. Form sửa công việc hiển thị lỗi tải thành viên, thử lại thành công và giữ các giá trị đang nhập.
- Chrome cũng xác nhận lỗi callback Google hiển thị khi quay về trang cần đăng nhập và con trỏ đổi đúng giữa nút bật và nút bị vô hiệu hóa.
- Sau khi sửa hai cảnh báo lint, Chrome xác nhận phiên đang đăng nhập được chuyển từ `#login` về `#home`. Khi đồng hồ giả lập qua nửa đêm, dashboard đổi ngày và nhãn hạn công việc chuyển từ **Ngày mai** sang **Hôm nay**.
- Việc đổi mã OAuth từ Google sang token diễn ra ở Supabase. Thay đổi frontend giúp nhìn thấy lỗi callback. Cấu hình Google provider và kết quả đăng nhập thành công với tài khoản thật nằm ngoài kết quả kiểm tra này.

Để xem lại diff bằng Git từ thư mục gốc repo, dùng các lệnh sau.

```text
git diff --stat 4b44ab2
git diff 4b44ab2 -- fe/src
git ls-files --others --exclude-standard
```
