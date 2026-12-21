# TaskFlow – Mã kiểm thử (SE113 Nhóm 18)

Mã kiểm thử đi kèm các tài liệu trong `docs/v2/` (TestPlan, TestCaseSpecification, TestCase, UnitTestCase, SystemTestCase, các Defect Log \_SE113_Gr18).
Đây là package riêng, **không sửa mã nguồn** trong `be/` và `fe/`.

| Thư mục          | Công cụ                                      | Nội dung                                                                       | Số ca |
| ---------------- | -------------------------------------------- | ------------------------------------------------------------------------------ | ----- |
| `unit-be/`       | Jest 30 + Supertest                          | F01–F24 (validate, mappers, http, services, middleware, authFlowStore, routes) | 228   |
| `unit-fe/`       | Vitest 5 + jsdom                             | F25–F35 (helpers dự án, syncQueue, api client, session)                        | 86    |
| `e2e/tests/api/` | Playwright (project `api`)                   | AUTH, PROF, PRJ, MEM, TSK, LST, TODO, TF, NTF, SRCH, ADM, SEC, NFR             | 191   |
| `e2e/tests/ui/`  | Playwright (project `ui`, Chromium 1440×900) | UI-AUTH, UI-PRJ, UI-KAN, UI-TSK, UI-GEN                                        | 38    |

Tên test theo mã trong tài liệu: `Fxx-UTCIDnn | N/A/B | điều kiện | kỳ vọng` và `ST-XXX-nn | mô tả | kỳ vọng`.
Ca thủ công / N/A được khai báo bằng `test.skip` để giữ đủ 229 ca hệ thống.

## Cài đặt

```bash
cd docs/v2/TestCode_SE113_Gr18
npm install
npx playwright install chromium   # chỉ cần cho E2E
```

`be/` và `fe/` cần `npm install` sẵn (unit test nạp mã nguồn và thư viện từ đó).

## Unit test (không cần mạng, không chạm Supabase)

```bash
npm run test:unit-be      # hoặc coverage:unit-be  → evidence/coverage-unit-be
npm run test:unit-fe      # hoặc coverage:unit-fe  → evidence/coverage-unit-fe
```

Biến môi trường được đặt giá trị giả và `config/supabase` bị mock, nên unit test không bao giờ gọi Supabase thật.

## E2E (chạy trên Supabase thật)

URL và publishable key của Supabase đã có giá trị mặc định; chỉ cần file `.env` ở thư mục gốc repo có
**`SUPABASE_SECRET_KEY`** (dùng để tạo/xóa tài khoản kiểm thử).

```bash
npm run test:e2e          # cả api + ui
npm run test:e2e-api
npm run test:e2e-ui
```

- Playwright tự khởi động BE (`:3100`, `DEADLINE_SCAN_MINUTES=0`) và FE (`:5180`, `VITE_API_URL=http://localhost:3100`).
- `global-setup` tạo 8 tài khoản `tf.e2e.<vai trò>.<runId>@taskflow.local` (mật khẩu `E2e@Pass123`);
  `global-teardown` xóa toàn bộ tài khoản `tf.e2e.*@taskflow.local` và dự án của họ. Đặt `E2E_KEEP_DATA=1` để giữ lại dữ liệu.
- Báo cáo: `evidence/e2e-results.json`, `evidence/playwright-report/`, ảnh/trace lỗi trong `evidence/`.

## Các ca FAIL (lỗi đã ghi trong Defect Log)

| Ca                       | Defect                                                                                    |
| ------------------------ | ----------------------------------------------------------------------------------------- |
| F05-UTCID07              | DEF-U-01 – requireEmail chấp nhận `a@b@example.com`                                       |
| F06-UTCID10, F06-UTCID11 | DEF-U-02 – mapEnum trả hàm của `Object.prototype`                                         |
| F07-UTCID09              | DEF-U-03 – parsePaging `pageSize=0` thành 20                                              |
| F19-UTCID07              | DEF-U-04 – body > 1MB trả 500 thay vì 413                                                 |
| F30-UTCID07              | DEF-U-05 – FE không chặn mật khẩu > 72 ký tự                                              |
| ST-PRJ-21, UI-PRJ-07     | DEF-S-01 – dự án lưu trữ vẫn cho sửa công việc                                            |
| ST-AUTH-20               | DEF-S-02 – đăng xuất với token hết hạn                                                    |
| ST-LST-16                | DEF-S-03 – `_` trong từ khóa là ký tự đại diện ILIKE                                      |
| ST-TF-05                 | DEF-S-04 – không tạo lại được key của flag đã xóa                                         |
| ST-SEC-05                | DEF-S-05 – body > 1MB trả 500                                                             |
| UI-AUTH-07               | DEF-S-06 – gợi ý mật khẩu "Tối thiểu 6 ký tự"                                             |
| UI-TSK-03                | DEF-S-07 – viewer thấy nút Hoàn thành/Mở lại                                              |
| UI-GEN-07                | DEF-S-08 – nút Trợ giúp & Phản hồi không mở gì                                            |
| ST-ADM-08                | DEF-S-09 – tài khoản bị khóa không nhận 403 "Tài khoản đã bị khóa." (token cũ bị trả 401) |
| UI-GEN-12 (thủ công)     | DEF-S-10 – khối "Sắp đến hạn (48h)" đếm việc hạn tới hôm nay + 2 ngày (~72 giờ)           |
