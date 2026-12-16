export function validateEmail(email: string) {
  return /^\S+@\S+\.\S+$/.test(email.trim()) ? null : 'Vui lòng nhập đúng địa chỉ email.';
}

export function validateNewPassword(password: string, confirmPassword: string) {
  if (password.length < 8) return 'Mật khẩu mới phải có ít nhất 8 ký tự.';
  if (password !== confirmPassword) return 'Mật khẩu xác nhận không khớp.';
  return null;
}
