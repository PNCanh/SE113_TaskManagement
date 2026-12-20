// Tạo 8 tài khoản kiểm thử (đã xác thực email) và đăng nhập sẵn 1 lần để dùng lại access token
// (tránh giới hạn tần suất đăng nhập của Supabase). Tài khoản admin được nâng system_role = admin.
import { BE_URL, PASSWORD } from './env';
import { ROLES, type E2EState, type Role, type TestUser, writeState } from './state';
import { adminClient, purgeTestData } from './supabaseAdmin';

const NAMES: Record<Role, string> = {
  owner: 'E2E Chủ dự án',
  manager: 'E2E Quản lý',
  member: 'E2E Thành viên',
  viewer: 'E2E Người xem',
  outsider: 'E2E Người ngoài',
  victim: 'E2E Nạn nhân',
  pwchange: 'E2E Đổi mật khẩu',
  admin: 'E2E Admin hệ thống',
};

export default async function globalSetup() {
  const admin = adminClient();
  await purgeTestData(); // dọn dữ liệu sót từ lần chạy trước (nếu có)
  const runId = Date.now().toString(36);
  const users = {} as Record<Role, TestUser>;

  for (const role of ROLES) {
    const email = `tf.e2e.${role}.${runId}@taskflow.local`;
    const fullName = `${NAMES[role]} ${runId}`;
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: PASSWORD,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    if (error) throw new Error(`Không tạo được tài khoản ${email}: ${error.message}`);
    const id = data.user.id as string;
    const updates: Record<string, unknown> = { full_name: fullName };
    if (role === 'admin') updates.system_role = 'admin';
    const { error: profileError } = await admin.from('profiles').update(updates).eq('id', id);
    if (profileError) throw new Error(`Không cập nhật được profile ${email}: ${profileError.message}`);
    users[role] = { role, id, email, fullName, password: PASSWORD, accessToken: '', refreshToken: '', expiresAt: 0, profile: {} };
  }

  for (const role of ROLES) {
    const response = await fetch(`${BE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: users[role].email, password: PASSWORD }),
    });
    const json = await response.json();
    if (!response.ok) throw new Error(`Đăng nhập ${role} thất bại (${response.status}): ${JSON.stringify(json)}`);
    users[role].accessToken = json.data.session.accessToken;
    users[role].refreshToken = json.data.session.refreshToken;
    users[role].expiresAt = json.data.session.expiresAt;
    users[role].profile = json.data.user;
  }

  const state: E2EState = { runId, users };
  writeState(state);
  console.log(`[e2e] runId=${runId}: đã tạo và đăng nhập ${ROLES.length} tài khoản kiểm thử.`);
}
