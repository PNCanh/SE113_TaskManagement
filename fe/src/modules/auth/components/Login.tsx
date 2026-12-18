import React, { useState } from 'react';
import { authApi, errorMessage, storeSession } from '../../../shared/api';
import { AuthFeedback } from '../../../shared/components/AuthFeedback';
import { AuthLayout } from '../../../shared/components/AuthLayout';
import { GoogleAuthButton } from '../../../shared/components/GoogleAuthButton';
import { Spinner } from '../../../shared/components/LoadingIndicator';

interface LoginProps {
  initialError?: string | null;
  onNavigateRegister: () => void;
  onNavigateForgotPassword: () => void;
  onLoginSuccess: () => void;
}

export function Login({ initialError, onNavigateRegister, onNavigateForgotPassword, onLoginSuccess }: LoginProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [pendingAction, setPendingAction] = useState<'email' | 'google' | null>(null);
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(
    initialError ? { type: 'error', text: initialError } : null,
  );
  const isBusy = pendingAction !== null;
  const isSubmittingEmail = pendingAction === 'email';
  const isContinuingGoogle = pendingAction === 'google';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setMessage(null);

    if (!email.trim() || !password.trim()) {
      setMessage({ type: 'error', text: 'Vui lòng nhập đầy đủ Email và Mật khẩu.' });
      return;
    }

    setPendingAction('email');
    try {
      storeSession(await authApi.login(email.trim(), password), rememberMe);
      onLoginSuccess();
    } catch (error) {
      setMessage({ type: 'error', text: errorMessage(error) });
    } finally {
      setPendingAction(null);
    }
  };

  const handleGoogleAuth = () => {
    if (isBusy) return;
    setMessage(null);
    setPendingAction('google');
    // Quay lại đúng trang đang mở (vd. #projects/...) sau khi đăng nhập, mặc định #home
    const hash = window.location.hash.slice(1);
    const returnTo = !hash || ['login', 'register', 'forgot-password'].includes(hash) ? 'home' : hash;
    window.location.href = authApi.googleUrl(`${window.location.origin}/#${returnTo}`);
  };

  return (
    <AuthLayout>
        <header className="mb-6 text-center">
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">Đăng nhập</h2>
          <p className="text-sm text-slate-500 mt-1.5 leading-normal">
            Chào mừng bạn quay trở lại. Vui lòng nhập thông tin để tiếp tục.
          </p>
        </header>

        <AuthFeedback message={message} />
        <GoogleAuthButton
          label="Tiếp tục với Google"
          loadingLabel="Đang chuyển đến Google..."
          loading={isContinuingGoogle}
          disabled={isBusy}
          onClick={handleGoogleAuth}
        />

        {/* Login Form */}
        <form onSubmit={handleSubmit} noValidate aria-busy={isSubmittingEmail} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="login-email" className="text-xs font-semibold text-slate-700">Email</label>
            <input
              id="login-email"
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
            <label htmlFor="login-password" className="text-xs font-semibold text-slate-700">Mật khẩu</label>
            <div className="relative flex items-center">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                className="w-full px-3.5 py-2.5 pr-10 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 transition"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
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

          <div className="flex items-center justify-between">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 cursor-pointer accent-blue-600"
              />
              <span>Ghi nhớ đăng nhập</span>
            </label>
            <button type="button" onClick={onNavigateForgotPassword} className="min-h-11 px-1 text-xs font-semibold text-blue-600 transition hover:text-blue-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">Quên mật khẩu?</button>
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
                <span>Đang đăng nhập...</span>
              </span>
            ) : (
              'Đăng nhập'
            )}
          </button>
        </form>

        {/* Switcher Footer */}
        <footer className="text-center text-xs text-slate-500 border-t border-slate-100 pt-5 mt-5">
          <p>
            Chưa có tài khoản?{' '}
            <button
              type="button"
              className="text-blue-600 hover:text-blue-700 hover:underline font-semibold transition cursor-pointer"
              onClick={onNavigateRegister}
            >
              Đăng ký ngay
            </button>
          </p>
        </footer>
    </AuthLayout>
  );
}
