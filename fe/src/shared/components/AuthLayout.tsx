import type { ReactNode } from "react";

interface AuthLayoutProps {
    children: ReactNode;
    cardWidthClass?: string;
}

export function AuthLayout({
    children,
    cardWidthClass = "max-w-[420px]",
}: AuthLayoutProps) {
    return (
        <div className="flex min-h-screen w-full flex-col items-center justify-center bg-slate-50 p-4 font-sans text-slate-900 sm:p-6">
            <div className="mb-6 flex flex-col items-center text-center">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
                    <svg
                        width="24"
                        height="24"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true">
                        <path d="M9 11l3 3L22 4" />
                        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                    </svg>
                </div>
                <p className="text-xl font-bold tracking-tight text-slate-900">
                    TaskFlow
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                    Ứng dụng Quản lý Công việc & Dự án
                </p>
            </div>

            <main
                className={`w-full ${cardWidthClass} rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8`}>
                {children}
            </main>

            <footer className="mt-8 text-center text-xs text-slate-400">
                © 2026 TaskFlow. Hệ thống Quản lý Công việc & Dự án.
            </footer>
        </div>
    );
}
