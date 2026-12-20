// Client Supabase quyền quản trị (secret key) – CHỈ dùng trong globalSetup/globalTeardown để
// tạo / xóa tài khoản kiểm thử. Test case luôn đi qua REST API của BE như người dùng thật.
import { SUPABASE_SECRET_KEY, SUPABASE_URL, beRequire } from './env';

export const TEST_EMAIL_PATTERN = 'tf.e2e.%@taskflow.local';

export function adminClient() {
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
    throw new Error('E2E cần SUPABASE_URL và SUPABASE_SECRET_KEY trong .env ở thư mục gốc để tạo/xóa tài khoản kiểm thử.');
  }
  const { createClient } = beRequire('@supabase/supabase-js');
  return createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Xóa toàn bộ dữ liệu kiểm thử: dự án do tài khoản tf.e2e.* sở hữu, rồi chính các tài khoản đó. */
export async function purgeTestData(log = console.log) {
  const admin = adminClient();
  const { data: profiles, error } = await admin.from('profiles').select('id, email').ilike('email', TEST_EMAIL_PATTERN);
  if (error) throw new Error(`Không đọc được profiles: ${error.message}`);
  const ids = (profiles ?? []).map((row: { id: string }) => row.id);
  if (!ids.length) return 0;

  const { error: projectError } = await admin.from('projects').delete().in('owner_id', ids);
  if (projectError) throw new Error(`Không xóa được dự án kiểm thử: ${projectError.message}`);
  for (const id of ids) {
    const { error: deleteError } = await admin.auth.admin.deleteUser(id);
    if (deleteError) log(`[e2e] Không xóa được tài khoản ${id}: ${deleteError.message}`);
  }
  log(`[e2e] Đã xóa ${ids.length} tài khoản kiểm thử và dự án của họ.`);
  return ids.length;
}
