import { useCallback, useEffect, useState, type FormEvent } from "react";
import { adminApi, errorMessage, type AdminUser } from "../../../shared/api";
import { useSession } from "../../../shared/auth/session";

type Message = { type: "success" | "error"; text: string } | null;

export function UserManagement() {
    const session = useSession();
    const [users, setUsers] = useState<AdminUser[]>([]);
    const [total, setTotal] = useState(0);
    const [query, setQuery] = useState("");
    const [showCreate, setShowCreate] = useState(false);
    const [fullName, setFullName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [role, setRole] = useState<"User" | "Admin">("User");
    const [selected, setSelected] = useState<AdminUser | null>(null);
    const [message, setMessage] = useState<Message>(null);
    const [busy, setBusy] = useState(false);
    const isAdmin = session?.user.roleCode === "admin";

    const load = useCallback(
        (q: string) =>
            adminApi
                .listUsers(q)
                .then((result) => {
                    setUsers(result.data);
                    setTotal(result.meta.total);
                })
                .catch((error) => setMessage({ type: "error", text: errorMessage(error) })),
        [],
    );

    useEffect(() => {
        if (!isAdmin) return;
        const timer = setTimeout(() => load(query), 300);
        return () => clearTimeout(timer);
    }, [query, isAdmin, load]);

    const run = async (action: () => Promise<string | undefined>) => {
        setBusy(true);
        setMessage(null);
        try {
            const text = await action();
            if (text) setMessage({ type: "success", text });
            await load(query);
        } catch (error) {
            setMessage({ type: "error", text: errorMessage(error) });
        } finally {
            setBusy(false);
        }
    };

    const createUser = (event: FormEvent) => {
        event.preventDefault();
        run(async () => {
            const result = await adminApi.createUser({ fullName: fullName.trim(), email: email.trim(), role, password: password || undefined });
            setFullName("");
            setEmail("");
            setPassword("");
            setShowCreate(false);
            return result.message ?? "Đã tạo tài khoản.";
        });
    };

    const update = (user: AdminUser, body: { role?: string; status?: string }, text: string) =>
        run(async () => {
            const updated = await adminApi.updateUser(user.id, body);
            if (selected?.id === user.id) setSelected(updated);
            return text;
        });

    if (!isAdmin) {
        return (
            <section className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
                Chỉ quản trị viên hệ thống mới truy cập được trang này.
            </section>
        );
    }

    return (
        <section aria-labelledby="user-management-title" className="space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Chỉ dành cho Admin</p>
                    <h1 id="user-management-title" className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">
                        Quản trị người dùng
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">Tìm kiếm, xem chi tiết, thêm và kiểm soát trạng thái tài khoản.</p>
                </div>
                <button type="button" onClick={() => setShowCreate(true)} className="min-h-11 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white">
                    + Thêm tài khoản
                </button>
            </div>
            {message && (
                <p role="status" className={`rounded-lg border p-3 text-sm ${message.type === "error" ? "border-rose-200 bg-rose-50 text-rose-700" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
                    {message.text}
                </p>
            )}
            {showCreate && (
                <form onSubmit={createUser} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-[1fr_1fr_1fr_120px_auto]">
                    <input value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Họ và tên" className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm" required />
                    <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email" className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm" required />
                    <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Mật khẩu (tùy chọn, ≥ 8 ký tự)" minLength={8} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm" />
                    <select value={role} onChange={(event) => setRole(event.target.value as "User" | "Admin")} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm">
                        <option>User</option>
                        <option>Admin</option>
                    </select>
                    <div className="flex gap-2">
                        <button type="button" onClick={() => setShowCreate(false)} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm">Hủy</button>
                        <button disabled={busy} className="min-h-11 rounded-lg bg-slate-950 px-3 text-sm font-semibold text-white disabled:opacity-60">Tạo</button>
                    </div>
                </form>
            )}
            <div className="flex items-center justify-between gap-3">
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm theo tên hoặc email..." aria-label="Tìm người dùng" className="min-h-11 w-full max-w-md rounded-lg border border-slate-300 bg-white px-3 text-sm" />
                <span className="text-xs text-slate-500">{total} tài khoản</span>
            </div>
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="divide-y divide-slate-100">
                    {!users.length && <p className="p-6 text-center text-sm text-slate-500">Không có tài khoản phù hợp.</p>}
                    {users.map((user) => {
                        const isSelf = user.id === session?.user.id;
                        return (
                            <article key={user.id} className="grid gap-3 p-4 md:grid-cols-[minmax(0,1fr)_110px_100px_auto] md:items-center">
                                <button type="button" onClick={() => setSelected(user)} className="min-w-0 text-left">
                                    <p className="truncate text-sm font-semibold text-slate-900">{user.fullName}{isSelf && <span className="font-normal text-slate-400"> (bạn)</span>}</p>
                                    <p className="truncate text-xs text-slate-500">{user.email}</p>
                                </button>
                                <select
                                    value={user.role}
                                    disabled={busy || isSelf}
                                    onChange={(event) => update(user, { role: event.target.value }, "Đã đổi vai trò.")}
                                    aria-label={`Vai trò của ${user.fullName}`}
                                    className="min-h-9 rounded-lg border border-slate-300 px-2 text-xs">
                                    <option>User</option>
                                    <option>Admin</option>
                                </select>
                                <span className={`text-xs font-medium ${user.statusCode === "active" ? "text-emerald-700" : "text-rose-700"}`}>{user.status}</span>
                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        disabled={busy || isSelf}
                                        onClick={() => update(user, { status: user.statusCode === "active" ? "banned" : "active" }, user.statusCode === "active" ? "Đã khóa tài khoản." : "Đã mở khóa tài khoản.")}
                                        className="min-h-11 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 disabled:opacity-40">
                                        {user.statusCode === "active" ? "Khóa tài khoản" : "Mở khóa"}
                                    </button>
                                    <button
                                        type="button"
                                        disabled={busy || isSelf}
                                        onClick={() => window.confirm(`Xóa tài khoản ${user.email}?`) && run(async () => { await adminApi.deleteUser(user.id); setSelected(null); return "Đã xóa tài khoản."; })}
                                        className="min-h-11 rounded-lg border border-rose-200 px-3 text-xs font-semibold text-rose-700 disabled:opacity-40">
                                        Xóa
                                    </button>
                                </div>
                            </article>
                        );
                    })}
                </div>
            </div>
            {selected && (
                <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
                    <div className="flex justify-between">
                        <div>
                            <h2 className="font-semibold text-slate-900">Chi tiết tài khoản</h2>
                            <p className="mt-2 text-sm text-slate-700">{selected.fullName} · {selected.email}</p>
                            <p className="mt-1 text-sm text-slate-600">
                                Vai trò: {selected.role} · Trạng thái: {selected.status} · Đăng nhập bằng: {selected.authProvider}
                            </p>
                            <p className="mt-1 text-sm text-slate-600">Tạo lúc: {new Date(selected.createdAt).toLocaleString("vi-VN")}</p>
                        </div>
                        <button type="button" onClick={() => setSelected(null)} className="h-11 px-3 text-sm font-semibold">Đóng</button>
                    </div>
                </div>
            )}
        </section>
    );
}
