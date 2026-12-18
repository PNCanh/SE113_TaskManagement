import { useState, type FormEvent } from 'react';
import { authApi, errorMessage } from '../../../shared/api';
import { AuthLayout } from '../../../shared/components/AuthLayout';
import { Spinner } from '../../../shared/components/LoadingIndicator';
import { validateEmail, validateNewPassword } from '../passwordReset';

interface ResetPasswordProps {
  /** Mã nhận được trên URL sau khi bấm link trong email (?recovery_code=). */
  recoveryCode: string | null;
  onNavigateLogin: () => void;
}

const FIELD_CLASS = 'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-100';
const BUTTON_CLASS = 'mt-1 min-h-11 w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950';

export function ResetPassword({ recoveryCode, onNavigateLogin }: ResetPasswordProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [done, setDone] = useState<null | 'sent' | 'reset'>(null);

  const requestLink = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isLoading) return;
    const validationError = validateEmail(email);
    if (validationError) return setError(validationError);
    setError('');
    setIsLoading(true);
    try {
      await authApi.forgotPassword(email.trim());
      setDone('sent');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  const resetPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isLoading) return;
    const validationError = validateNewPassword(password, confirmPassword);
    if (validationError) return setError(validationError);
    setError('');
    setIsLoading(true);
    try {
      await authApi.resetPassword(recoveryCode ?? '', password, confirmPassword);
      setDone('reset');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  if (done) {
    return (
      <AuthLayout cardWidthClass="max-w-[440px]">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
          </div>
          <h1 className="mt-4 text-xl font-semibold tracking-tight">{done === 'sent' ? 'Đã gửi email' : 'Đã đổi mật khẩu'}</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            {done === 'sent'
              ? `Nếu ${email.trim()} đã đăng ký, bạn sẽ nhận được liên kết đặt lại mật khẩu. Liên kết có hiệu lực trong 10 phút.`
              : 'Mật khẩu đã được cập nhật. Vui lòng đăng nhập lại.'}
          </p>
          <button type="button" onClick={onNavigateLogin} className={`${BUTTON_CLASS} mt-6`}>Quay lại đăng nhập</button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout cardWidthClass="max-w-[440px]">
      <button type="button" onClick={onNavigateLogin} className="mb-4 min-h-11 rounded-md pr-2 text-sm font-medium text-slate-600 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950">← Quay lại đăng nhập</button>
      <header className="mb-6">
        <h1 className="text-xl font-semibold tracking-tight">{recoveryCode ? 'Đặt mật khẩu mới' : 'Quên mật khẩu'}</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
          {recoveryCode ? 'Nhập mật khẩu mới cho tài khoản của bạn.' : 'Nhập email tài khoản, chúng tôi sẽ gửi liên kết đặt lại mật khẩu.'}
        </p>
      </header>

      {error && <p role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {recoveryCode ? (
        <form onSubmit={resetPassword} noValidate aria-busy={isLoading} className="flex flex-col gap-4">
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
          <button type="submit" disabled={isLoading} aria-busy={isLoading || undefined} className={BUTTON_CLASS}>
            {isLoading ? (
              <span role="status" className="inline-flex items-center justify-center gap-2">
                <Spinner className="h-4 w-4" />
                <span>Đang xử lý...</span>
              </span>
            ) : (
              'Đổi mật khẩu'
            )}
          </button>
        </form>
      ) : (
        <form onSubmit={requestLink} noValidate aria-busy={isLoading} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="reset-email" className="text-xs font-semibold text-slate-700">Email</label>
            <input id="reset-email" type="email" value={email} onChange={event => setEmail(event.target.value)} className={FIELD_CLASS} placeholder="name@example.com" autoComplete="email" required />
          </div>
          <button type="submit" disabled={isLoading} aria-busy={isLoading || undefined} className={BUTTON_CLASS}>
            {isLoading ? (
              <span role="status" className="inline-flex items-center justify-center gap-2">
                <Spinner className="h-4 w-4" />
                <span>Đang gửi...</span>
              </span>
            ) : (
              'Gửi liên kết đặt lại'
            )}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
