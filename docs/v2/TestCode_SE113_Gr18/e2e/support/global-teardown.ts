// Xóa hẳn dữ liệu kiểm thử sau mỗi lượt chạy (tài khoản tf.e2e.* và dự án của họ).
// Đặt E2E_KEEP_DATA=1 để giữ lại dữ liệu khi cần điều tra lỗi.
import { purgeTestData } from './supabaseAdmin';

export default async function globalTeardown() {
  if (process.env.E2E_KEEP_DATA === '1') {
    console.log('[e2e] E2E_KEEP_DATA=1: giữ lại dữ liệu kiểm thử.');
    return;
  }
  await purgeTestData();
}
