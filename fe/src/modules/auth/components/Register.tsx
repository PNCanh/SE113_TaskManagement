import React, { useState } from 'react';
import { authApi, errorMessage, storeSession } from '../../../shared/api';
import { AuthFeedback } from '../../../shared/components/AuthFeedback';
import { AuthLayout } from '../../../shared/components/AuthLayout';
import { GoogleAuthButton } from '../../../shared/components/GoogleAuthButton';
import { Spinner } from '../../../shared/components/LoadingIndicator';

interface RegisterProps {
  onNavigateLogin: () => void;
  /** Gọi khi đăng ký xong và đã có phiên (Supabase không yêu cầu xác thực email). */
  onRegistered: () => void;
}

export function Register({ onNavigateLogin, onRegistered }: RegisterProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pendingAction, setPendingAction] = useState<'email' | 'google' | null>(null);
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const isBusy = pendingAction !== null;
  const isSubmittingEmail = pendingAction === 'email';
  const isContinuingGoogle = pendingAction === 'google';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setMessage(null);

    if (!fullName.trim() || !email.trim() || !password.trim()) {
      setMessage({ type: 'error', text: 'Vui lòng điền đầy đủ các thông tin bắt buộc.' });
      return;
    }

    if (password !== confirmPassword) {
      setMessage({ type: 'error', text: 'Mật khẩu xác nhận không khớp.' });
      return;
    }

    if (password.length < 8) {
      setMessage({ type: 'error', text: 'Mật khẩu phải có ít nhất 8 ký tự.' });
      return;
    }

    setPendingAction('email');
    try {
      const result = await authApi.register(fullName.trim(), email.trim(), password, confirmPassword);
      if (result.session) {
        storeSession(result, true);
        onRegistered();
        return;
      }
      setMessage({
        type: 'success',
        text: result.message ?? 'Đăng ký tài khoản thành công! Vui lòng kiểm tra email để xác thực tài khoản.',
      });
      setTimeout(onNavigateLogin, 2500);
    } catch (error) {
      setMessage({ type: 'error', text: errorMessage(error) });
    } finally {
      setPendingAction(null);
    }
  };

  // Google: tài khoản được tạo tự động ở lần đăng nhập đầu tiên
  const handleGoogleAuth = () => {
    if (isBusy) return;
    setMessage(null);
    setPendingAction('google');
    window.location.href = authApi.googleUrl();
  };

  return (
    <AuthLayout>
        <header className="mb-6 text-center">
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">Tạo tài khoản mới</h2>
          <p className="text-sm text-slate-500 mt-1.5 leading-normal">
            Bắt đầu quản lý công việc và dự án hiệu quả hơn ngay hôm nay.
          </p>
        </header>

        <AuthFeedback message={message} />
        <GoogleAuthButton
          label="Đăng ký với Google"
          loadingLabel="Đang chuyển đến Google..."
          loading={isContinuingGoogle}
          disabled={isBusy}
          onClick={handleGoogleAuth}
        />

        {/* Register Form */}
        <form onSubmit={handleSubmit} noValidate aria-busy={isSubmittingEmail} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="reg-fullName" className="text-xs font-semibold text-slate-700">Họ và tên</label>
            <input
              id="reg-fullName"
              type="text"
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 transition"
              placeholder="Nguyễn Văn A"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="reg-email" className="text-xs font-semibold text-slate-700">Email</label>
            <input
              id="reg-email"
              type="email"
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 transition"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="reg-password" className="text-xs font-semibold text-slate-700">Mật khẩu</label>
            <div className="relative flex items-center">
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                className="w-full px-3.5 py-2.5 pr-10 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 transition"
                placeholder="Tối thiểu 6 ký tự"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
              <button
                type="button"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer rounded"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              >
                {showPassword ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="reg-confirmPassword" className="text-xs font-semibold text-slate-700">Xác nhận mật khẩu</label>
            <input
              id="reg-confirmPassword"
              type={showPassword ? 'text' : 'password'}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 transition"
              placeholder="Nhập lại mật khẩu"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-sm font-semibold transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed mt-1 shadow-xs"
            disabled={isBusy}
            aria-busy={isSubmittingEmail || undefined}
          >
            {isSubmittingEmail ? (
              <span role="status" className="inline-flex items-center justify-center gap-2">
                <Spinner className="w-4 h-4" />
                <span>Đang tạo tài khoản...</span>
              </span>
            ) : (
              'Tạo tài khoản'
            )}
          </button>
        </form>

        {/* Switcher Footer */}
        <footer className="text-center text-xs text-slate-500 border-t border-slate-100 pt-5 mt-5">
          <p>
            Đã có tài khoản?{' '}
            <button
              type="button"
              className="text-blue-600 hover:text-blue-700 hover:underline font-semibold transition cursor-pointer"
              onClick={onNavigateLogin}
            >
              Đăng nhập
            </button>
          </p>
        </footer>
    </AuthLayout>
  );
}
