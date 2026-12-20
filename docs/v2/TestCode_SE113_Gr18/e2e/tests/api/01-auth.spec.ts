// AUTH – Xác thực: đăng ký, đăng nhập, phiên, mật khẩu (SE113_Gr18_Test_Case.xls, sheet AUTH)
// 28 ca tự động + 6 ca thủ công (khai báo test.skip kèm lý do = Untested trong báo cáo).
import { expect, test } from '@playwright/test';
import { call } from '../../support/api';
import { PASSWORD } from '../../support/env';
import { user } from '../../support/state';

/** Đăng nhập lấy phiên riêng (không đụng tới token dùng chung của globalSetup). */
async function freshLogin(request: Parameters<typeof call>[0], role: Parameters<typeof user>[0]) {
  const res = await call(request, 'POST', '/api/auth/login', { body: { email: user(role).email, password: PASSWORD } });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body.data as { user: any; session: { accessToken: string; refreshToken: string } };
}

test.describe('AUTH – Mật khẩu', () => {
  test('ST-AUTH-21 | Quên mật khẩu với email hợp lệ | 200, thông báo trung lập', async ({ request }) => {
    const res = await call(request, 'POST', '/api/auth/forgot-password', { body: { email: 'khong.ton.tai.e2e@taskflow.local' } });
    expect(res.status).toBe(200);
    expect(res.body.data.message).toContain('Nếu email tồn tại');
  });

  test('ST-AUTH-22 | Quên mật khẩu email sai định dạng | 400', async ({ request }) => {
    const res = await call(request, 'POST', '/api/auth/forgot-password', { body: { email: 'sai-dinh-dang' } });
    expect(res.status).toBe(400);
  });

  test('ST-AUTH-23 | Đặt lại mật khẩu với mã khôi phục không hợp lệ | 401', async ({ request }) => {
    const res = await call(request, 'POST', '/api/auth/reset-password', {
      body: { code: 'ma-gia', password: PASSWORD, confirmPassword: PASSWORD },
    });
    expect(res.status).toBe(401);
  });

  test('ST-AUTH-24 | Đổi Google auth_code không hợp lệ | 401', async ({ request }) => {
    const res = await call(request, 'POST', '/api/auth/exchange', { body: { code: 'ma-gia' } });
    expect(res.status).toBe(401);
  });

  test('ST-AUTH-25 | Khởi tạo đăng nhập Google trả URL nhà cung cấp', async ({ request }) => {
    const res = await call(request, 'GET', '/api/auth/google?redirectTo=http://evil.example.com');
    expect(res.status).toBe(200);
    const url = new URL(res.body.data.url);
    expect(url.pathname).toContain('/auth/v1/authorize');
    expect(url.searchParams.get('provider')).toBe('google');
    // redirect_to luôn quay về BE callback, không bao giờ là domain lạ
    expect(url.searchParams.get('redirect_to') ?? '').not.toContain('evil.example.com');
  });

  test('ST-AUTH-26 | Đổi mật khẩu sai mật khẩu hiện tại | 400', async ({ request }) => {
    const res = await call(request, 'POST', '/api/auth/change-password', {
      as: 'victim',
      body: { currentPassword: 'SaiMatKhau1', newPassword: 'E2e@Pass999', confirmPassword: 'E2e@Pass999' },
    });
    expect(res.status).toBe(400);
  });

  test('ST-AUTH-27 | Đổi mật khẩu: xác nhận không khớp | 400', async ({ request }) => {
    const res = await call(request, 'POST', '/api/auth/change-password', {
      as: 'victim',
      body: { currentPassword: PASSWORD, newPassword: 'E2e@Pass999', confirmPassword: 'E2e@Pass998' },
    });
    expect(res.status).toBe(400);
  });

  test('ST-AUTH-28 | Đổi mật khẩu hợp lệ | đăng nhập bằng mật khẩu mới được, mật khẩu cũ bị từ chối', async ({ request }) => {
    const NEW = 'E2e@Pass456';
    const changed = await call(request, 'POST', '/api/auth/change-password', {
      as: 'pwchange',
      body: { currentPassword: PASSWORD, newPassword: NEW, confirmPassword: NEW },
    });
    expect(changed.status, JSON.stringify(changed.body)).toBe(200);

    const oldLogin = await call(request, 'POST', '/api/auth/login', { body: { email: user('pwchange').email, password: PASSWORD } });
    expect(oldLogin.status).toBe(401);
    const newLogin = await call(request, 'POST', '/api/auth/login', { body: { email: user('pwchange').email, password: NEW } });
    expect(newLogin.status).toBe(200);

    // Trả lại mật khẩu cũ để dữ liệu kiểm thử nhất quán
    const restored = await call(request, 'POST', '/api/auth/change-password', {
      token: newLogin.body.data.session.accessToken,
      body: { currentPassword: NEW, newPassword: PASSWORD, confirmPassword: PASSWORD },
    });
    expect(restored.status).toBe(200);
  });

  test.skip('ST-AUTH-31 | Quên mật khẩu: nhận email, bấm liên kết, đặt mật khẩu mới, đăng nhập bằng mật khẩu mới', () => {
    // Thủ công: cần hộp thư thật. Mã khôi phục sai đã kiểm tra tự động (ST-AUTH-23); thời hạn mã kiểm tra ở unit test F20.
  });
  test.skip("ST-AUTH-33 | Tài khoản Google chưa có mật khẩu đặt mật khẩu lần đầu trong Hồ sơ & Cài đặt", () => {
    // Thủ công: phụ thuộc ST-AUTH-32 (cần tài khoản Google thật).
  });
  test.skip("ST-AUTH-34 | Gửi yêu cầu quên mật khẩu liên tục → 429 'Bạn thao tác quá nhanh…'", () => {
    // Thủ công: không thực hiện tự động để tránh spam dịch vụ email của Supabase.
  });
});

test.describe('AUTH – Phiên đăng nhập', () => {
  test('ST-AUTH-14 | Gọi API bảo vệ không có token | 401', async ({ request }) => {
    const res = await call(request, 'GET', '/api/me');
    expect(res.status).toBe(401);
  });

  test('ST-AUTH-15 | Token giả mạo | 401', async ({ request }) => {
    const res = await call(request, 'GET', '/api/me', { token: 'eyJhbGciOiJIUzI1NiJ9.e30.invalid' });
    expect(res.status).toBe(401);
  });

  test('ST-AUTH-16 | Header Authorization không phải Bearer | 401', async ({ request }) => {
    const res = await call(request, 'GET', '/api/me', { headers: { Authorization: `Basic ${user('member').accessToken}` } });
    expect(res.status).toBe(401);
  });

  test('ST-AUTH-17 | Làm mới phiên bằng refresh token hợp lệ | 200 + token mới', async ({ request }) => {
    const s = await freshLogin(request, 'member');
    const res = await call(request, 'POST', '/api/auth/refresh', { body: { refreshToken: s.session.refreshToken } });
    expect(res.status).toBe(200);
    expect(res.body.data.session.accessToken).toBeTruthy();
    expect(res.body.data.session.refreshToken).not.toBe(s.session.refreshToken);
    expect(res.body.data.user.email).toBe(user('member').email);
  });

  test('ST-AUTH-18 | Refresh token không hợp lệ | 401', async ({ request }) => {
    const res = await call(request, 'POST', '/api/auth/refresh', { body: { refreshToken: 'khong-hop-le' } });
    expect(res.status).toBe(401);
  });

  test('ST-AUTH-19 | Đăng xuất thu hồi refresh token (refresh lại → 401)', async ({ request }) => {
    const s = await freshLogin(request, 'member');
    const out = await call(request, 'POST', '/api/auth/logout', { token: s.session.accessToken, body: { refreshToken: s.session.refreshToken } });
    expect(out.status).toBe(200);
    const res = await call(request, 'POST', '/api/auth/refresh', { body: { refreshToken: s.session.refreshToken } });
    expect(res.status).toBe(401);
  });

  // DEF-S-02: /logout đặt sau requireAuth ⇒ token hết hạn bị 401 thay vì đăng xuất thành công (kết quả mong đợi: Fail).
  test('ST-AUTH-20 | Đăng xuất khi access token đã hết hạn/không hợp lệ vẫn thành công', async ({ request }) => {
    const res = await call(request, 'POST', '/api/auth/logout', { token: 'expired.token.value', body: {} });
    expect(res.status).toBe(200);
  });
});

test.describe('AUTH – Đăng ký', () => {
  const email = 'e2e.reg@taskflow.local';

  test('ST-AUTH-08 | Đăng ký thiếu họ tên | 400', async ({ request }) => {
    const res = await call(request, 'POST', '/api/auth/register', { body: { fullName: '  ', email, password: PASSWORD } });
    expect(res.status).toBe(400);
    expect(res.body.error.details.field).toBe('fullName');
  });

  test('ST-AUTH-09 | Đăng ký mật khẩu 7 ký tự (biên dưới - 1) | 400', async ({ request }) => {
    const res = await call(request, 'POST', '/api/auth/register', { body: { fullName: 'E2E', email, password: 'Abc@123' } });
    expect(res.status).toBe(400);
    expect(res.body.error.details.field).toBe('password');
  });

  test('ST-AUTH-10 | Đăng ký mật khẩu 73 ký tự (biên trên + 1) | 400', async ({ request }) => {
    const res = await call(request, 'POST', '/api/auth/register', { body: { fullName: 'E2E', email, password: 'a'.repeat(73) } });
    expect(res.status).toBe(400);
    expect(res.body.error.details.field).toBe('password');
  });

  test('ST-AUTH-11 | Đăng ký xác nhận mật khẩu không khớp | 400', async ({ request }) => {
    const res = await call(request, 'POST', '/api/auth/register', {
      body: { fullName: 'E2E', email, password: PASSWORD, confirmPassword: `${PASSWORD}x` },
    });
    expect(res.status).toBe(400);
    expect(res.body.error.details.field).toBe('confirmPassword');
  });

  test('ST-AUTH-12 | Đăng ký email sai định dạng | 400', async ({ request }) => {
    const res = await call(request, 'POST', '/api/auth/register', { body: { fullName: 'E2E', email: 'e2e.reg@', password: PASSWORD } });
    expect(res.status).toBe(400);
  });

  test('ST-AUTH-13 | Đăng ký email đã tồn tại | 409 EMAIL_EXISTS (hoặc phản hồi chống dò email)', async ({ request }) => {
    const res = await call(request, 'POST', '/api/auth/register', {
      body: { fullName: 'E2E Dup', email: user('member').email, password: PASSWORD, confirmPassword: PASSWORD },
    });
    if (res.status === 409) expect(res.body.error.code).toBe('EMAIL_EXISTS');
    else {
      // Chống dò email: không được cấp phiên cho tài khoản đã tồn tại
      expect(res.status).toBe(201);
      expect(res.body.data.session).toBeNull();
    }
  });

  test.skip('ST-AUTH-29 | Đăng ký tài khoản mới bằng email thật → nhận email xác thực, bấm liên kết rồi đăng nhập được', () => {
    // Thủ công: cần hộp thư thật; luồng UI đã kiểm tra với API giả lập (UI-AUTH-09).
  });
});

test.describe('AUTH – Đăng nhập', () => {
  test('ST-AUTH-01 | Đăng nhập email + mật khẩu đúng', async ({ request }) => {
    const res = await call(request, 'POST', '/api/auth/login', { body: { email: user('member').email, password: PASSWORD } });
    expect(res.status).toBe(200);
    expect(res.body.data.session.accessToken).toBeTruthy();
    expect(res.body.data.session.refreshToken).toBeTruthy();
    expect(res.body.data.user).toMatchObject({ id: user('member').id, email: user('member').email, roleCode: 'user', statusCode: 'active' });
  });

  test('ST-AUTH-02 | Đăng nhập email viết HOA vẫn nhận (không phân biệt hoa/thường)', async ({ request }) => {
    const res = await call(request, 'POST', '/api/auth/login', { body: { email: user('member').email.toUpperCase(), password: PASSWORD } });
    expect(res.status).toBe(200);
    expect(res.body.data.user.id).toBe(user('member').id);
  });

  test("ST-AUTH-03 | Sai mật khẩu | 401 'Email hoặc mật khẩu không đúng.'", async ({ request }) => {
    const res = await call(request, 'POST', '/api/auth/login', { body: { email: user('member').email, password: 'SaiMatKhau1' } });
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Email hoặc mật khẩu không đúng.');
  });

  test('ST-AUTH-04 | Email chưa đăng ký | 401 (không lộ email tồn tại)', async ({ request }) => {
    const res = await call(request, 'POST', '/api/auth/login', { body: { email: 'khong.ton.tai.e2e@taskflow.local', password: PASSWORD } });
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Email hoặc mật khẩu không đúng.');
  });

  test('ST-AUTH-05 | Bỏ trống mật khẩu | 400', async ({ request }) => {
    const res = await call(request, 'POST', '/api/auth/login', { body: { email: user('member').email, password: '' } });
    expect(res.status).toBe(400);
  });

  test('ST-AUTH-06 | Email sai định dạng | 400', async ({ request }) => {
    const res = await call(request, 'POST', '/api/auth/login', { body: { email: 'abc', password: PASSWORD } });
    expect(res.status).toBe(400);
  });

  test("ST-AUTH-07 | Body JSON hỏng | 400 'Dữ liệu JSON không hợp lệ.'", async ({ request }) => {
    const res = await call(request, 'POST', '/api/auth/login', { raw: '{bad json' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  test.skip("ST-AUTH-30 | Đăng nhập tài khoản chưa xác thực email → 403 'Email chưa được xác thực…'", () => {
    // Thủ công: cần tạo tài khoản qua đăng ký thật (gửi email). Nhánh mã lỗi đã rà soát mã nguồn (authError).
  });
  test.skip('ST-AUTH-32 | Đăng nhập bằng Google lần đầu → tạo hồ sơ (auth_provider = google) và vào trang chủ', () => {
    // Thủ công: cần tài khoản Google thật và OAuth consent; bước khởi tạo URL đã kiểm tra (ST-AUTH-25).
  });
});
