import { useState, type FormEvent } from 'react';
import { AuthLayout } from '../../../shared/components/AuthLayout';
import { validatePasswordReset } from '../passwordReset';

interface ResetPasswordProps {
  onNavigateLogin: () => void;
}

const FIELD_CLASS = 'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-100';

export function ResetPassword({ onNavigateLogin }: ResetPasswordProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isComplete, setIsComplete] = useState(false);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationError = validatePasswordReset(email, password, confirmPassword);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError('');
    setIsComplete(true);
  };

  return (
    <AuthLayout cardWidthClass="max-w-[440px]">
        {isComplete ? (
          <div className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
            </div>
            <h1 className="mt-4 text-xl font-semibold tracking-tight">Đã đổi mật khẩu</h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">Mật khẩu của tài khoản {email.trim()} đã được cập nhật.</p>
            <button type="button" onClick={onNavigateLogin} className="mt-6 min-h-11 w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950">Quay lại đăng nhập</button>
          </div>
        ) : (
          <>
            <button type="button" onClick={onNavigateLogin} className="mb-4 min-h-11 rounded-md pr-2 text-sm font-medium text-slate-600 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950">← Quay lại đăng nhập</button>
            <header className="mb-6">
              <h1 className="text-xl font-semibold tracking-tight">Đổi mật khẩu</h1>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-500">Nhập email tài khoản và thiết lập mật khẩu mới.</p>
            </header>

            {error && <p role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

            <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="reset-email" className="text-xs font-semibold text-slate-700">Email</label>
                <input id="reset-email" type="email" value={email} onChange={event => setEmail(event.target.value)} className={FIELD_CLASS} placeholder="name@example.com" autoComplete="email" required />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="reset-password" className="text-xs font-semibold text-slate-700">Mật khẩu mới</label>
                <input id="reset-password" type={showPassword ? 'text' : 'password'} value={password} onChange={event => setPassword(event.target.value)} className={FIELD_CLASS} placeholder="Ít nhất 8 ký tự" autoComplete="new-password" required />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="reset-confirm-password" className="text-xs font-semibold text-slate-700">Xác nhận mật khẩu mới</label>
                <input id="reset-confirm-password" type={showPassword ? 'text' : 'password'} value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} className={FIELD_CLASS} placeholder="Nhập lại mật khẩu mới" autoComplete="new-password" required />
              </div>
              <label className="inline-flex cursor-pointer select-none items-center gap-2 text-xs text-slate-600">
                <input type="checkbox" checked={showPassword} onChange={event => setShowPassword(event.target.checked)} className="h-4 w-4 cursor-pointer accent-blue-600" />
                Hiện mật khẩu
              </label>
              <button type="submit" className="mt-1 min-h-11 w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950">Đổi mật khẩu</button>
            </form>
          </>
        )}
    </AuthLayout>
  );
}
