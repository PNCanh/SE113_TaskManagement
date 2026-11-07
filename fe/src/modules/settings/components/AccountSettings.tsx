import { useState, type FormEvent } from 'react';
import { validatePasswordReset } from '../../auth/passwordReset';

export function AccountSettings() {
  const [fullName, setFullName] = useState('Linh Nguyễn');
  const [notifyInApp, setNotifyInApp] = useState(true);
  const [notifyEmail, setNotifyEmail] = useState(true);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');

  const changePassword = (event: FormEvent) => {
    event.preventDefault();
    const error = validatePasswordReset('linh.nguyen@alphacorp.vn', password, confirmPassword);
    setMessage(error ?? 'Đã cập nhật mật khẩu thành công.');
    if (!error) { setPassword(''); setConfirmPassword(''); }
  };

  return <section aria-labelledby="settings-title" className="mx-auto w-full max-w-3xl space-y-5"><div><h1 id="settings-title" className="text-2xl font-semibold tracking-tight text-slate-950">Hồ sơ và cài đặt</h1><p className="mt-1 text-sm text-slate-500">Cập nhật thông tin cá nhân, tùy chọn thông báo và mật khẩu.</p></div>{message && <p role="status" className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">{message}</p>}
    <form onSubmit={event => { event.preventDefault(); setMessage('Đã cập nhật hồ sơ.'); }} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5"><h2 className="font-semibold text-slate-900">Thông tin cá nhân</h2><div><label htmlFor="profile-name" className="text-sm font-medium">Họ và tên</label><input id="profile-name" value={fullName} onChange={event => setFullName(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm" required /></div><div><label htmlFor="profile-email" className="text-sm font-medium">Email</label><input id="profile-email" value="linh.nguyen@alphacorp.vn" readOnly className="mt-1 min-h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500" /></div><button className="min-h-11 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white">Lưu hồ sơ</button></form>
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5"><h2 className="font-semibold text-slate-900">Tùy chọn thông báo</h2><label className="flex min-h-11 items-center justify-between gap-3"><span className="text-sm text-slate-700">Nhận thông báo trong ứng dụng</span><input type="checkbox" checked={notifyInApp} onChange={event => setNotifyInApp(event.target.checked)} className="h-5 w-5 accent-blue-600" /></label><label className="flex min-h-11 items-center justify-between gap-3"><span className="text-sm text-slate-700">Nhận thông báo qua email</span><input type="checkbox" checked={notifyEmail} onChange={event => setNotifyEmail(event.target.checked)} className="h-5 w-5 accent-blue-600" /></label></div>
    <form onSubmit={changePassword} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5"><h2 className="font-semibold text-slate-900">Thay đổi mật khẩu</h2><input type="password" value={password} onChange={event => setPassword(event.target.value)} placeholder="Mật khẩu mới (ít nhất 8 ký tự)" autoComplete="new-password" className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm" required /><input type="password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} placeholder="Xác nhận mật khẩu mới" autoComplete="new-password" className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm" required /><button className="min-h-11 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white">Đổi mật khẩu</button></form>
  </section>;
}
