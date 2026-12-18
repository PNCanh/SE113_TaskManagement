import { Spinner } from './LoadingIndicator';

interface GoogleAuthButtonProps {
  label: string;
  disabled: boolean;
  loading?: boolean;
  loadingLabel?: string;
  onClick: () => void;
}

export function GoogleAuthButton({
  label,
  disabled,
  loading = false,
  loadingLabel = 'Đang chuyển đến Google...',
  onClick,
}: GoogleAuthButtonProps) {
  return (
    <>
      <button
        type="button"
        aria-busy={loading || undefined}
        className="flex w-full items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:border-slate-400 hover:bg-slate-50/80 disabled:opacity-50"
        onClick={onClick}
        disabled={disabled}
      >
        {loading ? (
          <span role="status" className="inline-flex items-center justify-center gap-2">
            <Spinner className="h-4 w-4 text-slate-600" />
            <span>{loadingLabel}</span>
          </span>
        ) : (
          <>
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.65v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.14z" />
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z" />
              <path fill="#FBBC05" d="M5.28 14.27a7.19 7.19 0 0 1 0-4.54V6.58H1.25A11.97 11.97 0 0 0 0 12c0 1.92.45 3.74 1.25 5.42l4.03-3.15z" />
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z" />
            </svg>
            <span>{label}</span>
          </>
        )}
      </button>
      <div className="relative flex items-center py-3">
        <span className="grow border-t border-slate-200" />
        <span className="mx-3 shrink-0 text-xs lowercase text-slate-400">hoặc</span>
        <span className="grow border-t border-slate-200" />
      </div>
    </>
  );
}
