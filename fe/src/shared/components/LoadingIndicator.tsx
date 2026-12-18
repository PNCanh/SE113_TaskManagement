interface SpinnerProps {
  className?: string;
}

interface LoadingStateProps {
  label?: string;
  className?: string;
}

export function Spinner({ className = 'h-4 w-4' }: SpinnerProps) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 animate-spin rounded-full border-2 border-current/25 border-t-current ${className}`}
    />
  );
}

export function LoadingState({ label = 'Đang tải...', className = '' }: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center justify-center gap-2 text-sm text-slate-500 ${className}`}
    >
      <Spinner className="h-4 w-4" />
      <span>{label}</span>
    </div>
  );
}
