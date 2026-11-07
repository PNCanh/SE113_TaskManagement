export function validatePasswordReset(email: string, password: string, confirmPassword: string) {
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) return 'Vui lòng nhập đúng địa chỉ email.';
  if (password.length < 8) return 'Mật khẩu mới phải có ít nhất 8 ký tự.';
  if (password !== confirmPassword) return 'Mật khẩu xác nhận không khớp.';
  return null;
}
