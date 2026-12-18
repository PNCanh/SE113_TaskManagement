import { useState, type FormEvent } from "react";
import { authApi, errorMessage, meApi } from "../../../shared/api";
import { getSession, updateSessionUser, useSession } from "../../../shared/auth/session";
import { LoadingState, Spinner } from "../../../shared/components/LoadingIndicator";
import { validateNewPassword } from "../../auth/passwordReset";

type Message = { type: "success" | "error"; text: string } | null;
type PendingAction = null | "profile" | "notifyInApp" | "notifyEmail" | "password";

export function AccountSettings() {
    const session = useSession();
    const user = session?.user;
    const [fullName, setFullName] = useState(user?.fullName ?? "");
    const [currentPassword, setCurrentPassword] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [message, setMessage] = useState<Message>(null);
    const [pendingAction, setPendingAction] = useState<PendingAction>(null);
    const busy = pendingAction !== null;
    const isGoogle = user?.authProvider === "google";

    const run = async (actionType: Exclude<PendingAction, null>, action: () => Promise<string>) => {
        if (busy) return;
        setPendingAction(actionType);
        setMessage(null);
        try {
            setMessage({ type: "success", text: await action() });
        } catch (error) {
            setMessage({ type: "error", text: errorMessage(error) });
        } finally {
            setPendingAction(null);
        }
    };

    const saveProfile = (event: FormEvent) => {
        event.preventDefault();
        if (!fullName.trim()) return setMessage({ type: "error", text: "Vui lòng nhập họ và tên." });
        run("profile", async () => {
            updateSessionUser(await meApi.update({ fullName: fullName.trim() }));
            return "Đã cập nhật hồ sơ.";
        });
    };

    const togglePreference = (field: "notifyInApp" | "notifyEmail", value: boolean) =>
        run(field, async () => {
            updateSessionUser(await meApi.update({ [field]: value }));
            return "Đã lưu tùy chọn thông báo.";
        });

    const changePassword = (event: FormEvent) => {
        event.preventDefault();
        const error = validateNewPassword(password, confirmPassword);
        if (error) return setMessage({ type: "error", text: error });
        if (!isGoogle && !currentPassword) return setMessage({ type: "error", text: "Vui lòng nhập mật khẩu hiện tại." });
        run("password", async () => {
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
            <form onSubmit={saveProfile} aria-busy={pendingAction === "profile"} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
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
                <button
                    type="submit"
                    disabled={busy}
                    aria-busy={pendingAction === "profile" || undefined}
                    className="min-h-11 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white disabled:opacity-60">
                    {pendingAction === "profile" ? (
                        <span role="status" className="inline-flex items-center justify-center gap-2">
                            <Spinner className="h-4 w-4" />
                            Đang lưu...
                        </span>
                    ) : (
                        "Lưu hồ sơ"
                    )}
                </button>
            </form>
            <div aria-busy={pendingAction === "notifyInApp" || pendingAction === "notifyEmail"} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between gap-2">
                    <h2 className="font-semibold text-slate-900">Tùy chọn thông báo</h2>
                    {(pendingAction === "notifyInApp" || pendingAction === "notifyEmail") && (
                        <LoadingState label="Đang lưu tùy chọn..." className="text-xs" />
                    )}
                </div>
                <label className={`flex min-h-11 items-center justify-between gap-3 ${busy ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}>
                    <span className="text-sm text-slate-700">Nhận thông báo trong ứng dụng</span>
                    <input type="checkbox" checked={user.notifyInApp} disabled={busy} onChange={(event) => togglePreference("notifyInApp", event.target.checked)} className="h-5 w-5 accent-blue-600" />
                </label>
                <label className={`flex min-h-11 items-center justify-between gap-3 ${busy ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}>
                    <span className="text-sm text-slate-700">Nhận thông báo qua email <span className="text-xs text-slate-400">(sắp có)</span></span>
                    <input type="checkbox" checked={user.notifyEmail} disabled={busy} onChange={(event) => togglePreference("notifyEmail", event.target.checked)} className="h-5 w-5 accent-blue-600" />
                </label>
            </div>
            <form onSubmit={changePassword} aria-busy={pendingAction === "password"} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="font-semibold text-slate-900">Thay đổi mật khẩu</h2>
                {isGoogle && <p className="text-xs text-slate-500">Tài khoản Google chưa có mật khẩu có thể đặt mật khẩu mới mà không cần mật khẩu hiện tại.</p>}
                <input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} placeholder={isGoogle ? "Mật khẩu hiện tại (nếu đã đặt)" : "Mật khẩu hiện tại"} autoComplete="current-password" className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm" required={!isGoogle} />
                <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Mật khẩu mới (ít nhất 8 ký tự)" autoComplete="new-password" className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm" required />
                <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Xác nhận mật khẩu mới" autoComplete="new-password" className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm" required />
                <button
                    type="submit"
                    disabled={busy}
                    aria-busy={pendingAction === "password" || undefined}
                    className="min-h-11 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white disabled:opacity-60">
                    {pendingAction === "password" ? (
                        <span role="status" className="inline-flex items-center justify-center gap-2">
                            <Spinner className="h-4 w-4" />
                            Đang đổi mật khẩu...
                        </span>
                    ) : (
                        "Đổi mật khẩu"
                    )}
                </button>
            </form>
        </section>
    );
}
