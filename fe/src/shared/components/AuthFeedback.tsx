interface AuthFeedbackProps {
    message: { type: "error" | "success"; text: string } | null;
}

export function AuthFeedback({ message }: AuthFeedbackProps) {
    if (!message) return null;

    return (
        <div
            className={`mb-5 flex items-start gap-2.5 rounded-lg border p-3 text-xs leading-relaxed ${message.type === "error" ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}
            role="alert">
            <svg
                className="mt-0.5 shrink-0"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true">
                {message.type === "error" ? (
                    <>
                        <circle cx="12" cy="12" r="10" />
                        <line x1="12" y1="8" x2="12" y2="12" />
                        <line x1="12" y1="16" x2="12.01" y2="16" />
                    </>
                ) : (
                    <>
                        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                        <polyline points="22 4 12 14.01 9 11.01" />
                    </>
                )}
            </svg>
            <span>{message.text}</span>
        </div>
    );
}
