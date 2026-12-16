import { useState, type FormEvent } from "react";
import { authApi, errorMessage, meApi } from "../../../shared/api";
import { getSession, updateSessionUser, useSession } from "../../../shared/auth/session";
import { validateNewPassword } from "../../auth/passwordReset";

type Message = { type: "success" | "error"; text: string } | null;

export function AccountSettings() {
    const session = useSession();
    const user = session?.user;
    const [fullName, setFullName] = useState(user?.fullName ?? "");
    const [currentPassword, setCurrentPassword] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [message, setMessage] = useState<Message>(null);
    const [busy, setBusy] = useState(false);
    const isGoogle = user?.authProvider === "google";

    const run = async (action: () => Promise<string>) => {
        setBusy(true);
        setMessage(null);
        try {
            setMessage({ type: "success", text: await action() });
        } catch (error) {
            setMessage({ type: "error", text: errorMessage(error) });
        } finally {
            setBusy(false);
        }
    };

    const saveProfile = (event: FormEvent) => {
        event.preventDefault();
        if (!fullName.trim()) return setMessage({ type: "error", text: "Vui lòng nhập họ và tên." });
        run(async () => {
            updateSessionUser(await meApi.update({ fullName: fullName.trim() }));
            return "Đã cập nhật hồ sơ.";
        });
    };

    const togglePreference = (field: "notifyInApp" | "notifyEmail", value: boolean) =>
        run(async () => {
            updateSessionUser(await meApi.update({ [field]: value }));
            return "Đã lưu tùy chọn thông báo.";
        });

    const changePassword = (event: FormEvent) => {
        event.preventDefault();
        const error = validateNewPassword(password, confirmPassword);
        if (error) return setMessage({ type: "error", text: error });
        if (!isGoogle && !currentPassword) return setMessage({ type: "error", text: "Vui lòng nhập mật khẩu hiện tại." });
        run(async () => {
            const result = await authApi.changePassword({
                currentPassword: currentPassword || undefined,
                newPassword: password,
                confirmPassword,
                refreshToken: getSession()?.refreshToken,
            });
            setCurrentPassword("");
            setPassword("");
            setConfirmPassword("");
            return result.message;
        });
    };

    if (!user) return null;

    return (
        <section aria-labelledby="settings-title" className="mx-auto w-full max-w-3xl space-y-5">
            <div>
                <h1 id="settings-title" className="text-2xl font-semibold tracking-tight text-slate-950">
                    Hồ sơ và cài đặt
                </h1>
                <p className="mt-1 text-sm text-slate-500">Cập nhật thông tin cá nhân, tùy chọn thông báo và mật khẩu.</p>
            </div>
            {message && (
                <p
                    role="status"
                    className={`rounded-lg border p-3 text-sm ${message.type === "error" ? "border-rose-200 bg-rose-50 text-rose-700" : "border-blue-200 bg-blue-50 text-blue-800"}`}>
                    {message.text}
                </p>
            )}
            <form onSubmit={saveProfile} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="font-semibold text-slate-900">Thông tin cá nhân</h2>
                <div>
                    <label htmlFor="profile-name" className="text-sm font-medium">Họ và tên</label>
                    <input id="profile-name" value={fullName} onChange={(event) => setFullName(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm" required />
                </div>
                <div>
                    <label htmlFor="profile-email" className="text-sm font-medium">Email</label>
                    <input id="profile-email" value={user.email} readOnly className="mt-1 min-h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500" />
                </div>
                <p className="text-xs text-slate-500">
                    Vai trò: {user.role} · Đăng nhập bằng: {isGoogle ? "Google" : "Email"}
                </p>
                <button disabled={busy} className="min-h-11 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white disabled:opacity-60">Lưu hồ sơ</button>
            </form>
            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="font-semibold text-slate-900">Tùy chọn thông báo</h2>
                <label className="flex min-h-11 items-center justify-between gap-3">
                    <span className="text-sm text-slate-700">Nhận thông báo trong ứng dụng</span>
                    <input type="checkbox" checked={user.notifyInApp} disabled={busy} onChange={(event) => togglePreference("notifyInApp", event.target.checked)} className="h-5 w-5 accent-blue-600" />
                </label>
                <label className="flex min-h-11 items-center justify-between gap-3">
                    <span className="text-sm text-slate-700">Nhận thông báo qua email <span className="text-xs text-slate-400">(sắp có)</span></span>
                    <input type="checkbox" checked={user.notifyEmail} disabled={busy} onChange={(event) => togglePreference("notifyEmail", event.target.checked)} className="h-5 w-5 accent-blue-600" />
                </label>
            </div>
            <form onSubmit={changePassword} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="font-semibold text-slate-900">Thay đổi mật khẩu</h2>
                {isGoogle && <p className="text-xs text-slate-500">Tài khoản Google chưa có mật khẩu có thể đặt mật khẩu mới mà không cần mật khẩu hiện tại.</p>}
                <input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} placeholder={isGoogle ? "Mật khẩu hiện tại (nếu đã đặt)" : "Mật khẩu hiện tại"} autoComplete="current-password" className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm" required={!isGoogle} />
                <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Mật khẩu mới (ít nhất 8 ký tự)" autoComplete="new-password" className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm" required />
                <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Xác nhận mật khẩu mới" autoComplete="new-password" className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm" required />
                <button disabled={busy} className="min-h-11 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white disabled:opacity-60">Đổi mật khẩu</button>
            </form>
        </section>
    );
}
