import { useEffect, useState, type FormEvent } from "react";
import { adminApi, errorMessage, type AdminUser } from "../../../shared/api";
import { useSession } from "../../../shared/auth/session";
import { LoadingState, Spinner } from "../../../shared/components/LoadingIndicator";

type Message = { type: "success" | "error"; text: string } | null;

export function UserManagement() {
    const session = useSession();
    const [users, setUsers] = useState<AdminUser[]>([]);
    const [total, setTotal] = useState(0);
    const [query, setQuery] = useState("");
    const [debouncedQuery, setDebouncedQuery] = useState("");
    const [reloadKey, setReloadKey] = useState(0);
    const [loadedKey, setLoadedKey] = useState<string | null>(null);
    const [loadError, setLoadError] = useState("");
    const [showCreate, setShowCreate] = useState(false);
    const [fullName, setFullName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [role, setRole] = useState<"User" | "Admin">("User");
    const [selected, setSelected] = useState<AdminUser | null>(null);
    const [message, setMessage] = useState<Message>(null);
    const [pendingKey, setPendingKey] = useState<string | null>(null);
    const isAdmin = session?.user.roleCode === "admin";
    const busy = pendingKey !== null;
    const requestKey = `${debouncedQuery}\0${reloadKey}`;
    const isLoading = isAdmin && (loadedKey !== requestKey || query !== debouncedQuery);

    useEffect(() => {
        const timer = setTimeout(() => setDebouncedQuery(query), 300);
        return () => clearTimeout(timer);
    }, [query]);

    useEffect(() => {
        if (!isAdmin) return;
        let cancelled = false;
        adminApi
            .listUsers(debouncedQuery)
            .then((result) => {
                if (cancelled) return;
                setUsers(result.data);
                setTotal(result.meta.total);
                setLoadError("");
                setLoadedKey(requestKey);
            })
            .catch((error) => {
                if (cancelled) return;
                setLoadError(errorMessage(error));
                setLoadedKey(requestKey);
            });
        return () => { cancelled = true; };
    }, [debouncedQuery, isAdmin, requestKey]);

    const run = async (key: string, action: () => Promise<string | undefined>) => {
        if (busy) return;
        setPendingKey(key);
        setMessage(null);
        try {
            const text = await action();
            if (text) setMessage({ type: "success", text });
            setReloadKey((key) => key + 1);
        } catch (error) {
            setMessage({ type: "error", text: errorMessage(error) });
        } finally {
            setPendingKey(null);
        }
    };

    const createUser = (event: FormEvent) => {
        event.preventDefault();
        run("create", async () => {
            const result = await adminApi.createUser({ fullName: fullName.trim(), email: email.trim(), role, password: password || undefined });
            setFullName("");
            setEmail("");
            setPassword("");
            setShowCreate(false);
            return result.message ?? "Đã tạo tài khoản.";
        });
    };

    const update = (key: string, user: AdminUser, body: { role?: string; status?: string }, text: string) =>
        run(key, async () => {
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
                <form onSubmit={createUser} aria-busy={pendingKey === "create"} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-[1fr_1fr_1fr_120px_auto]">
                    <input value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Họ và tên" className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm" required />
                    <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email" className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm" required />
                    <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Mật khẩu (tùy chọn, ≥ 8 ký tự)" minLength={8} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm" />
                    <select value={role} onChange={(event) => setRole(event.target.value as "User" | "Admin")} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm">
                        <option>User</option>
                        <option>Admin</option>
                    </select>
                    <div className="flex gap-2">
                        <button type="button" disabled={busy} onClick={() => setShowCreate(false)} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm disabled:opacity-50">Hủy</button>
                        <button type="submit" disabled={busy} aria-busy={pendingKey === "create" || undefined} className="min-h-11 rounded-lg bg-slate-950 px-3 text-sm font-semibold text-white disabled:opacity-60">
                            {pendingKey === "create" ? (
                                <span role="status" className="inline-flex items-center gap-1.5">
                                    <Spinner className="h-3.5 w-3.5" />
                                    Đang tạo...
                                </span>
                            ) : (
                                "Tạo"
                            )}
                        </button>
                    </div>
                </form>
            )}
            <div className="flex items-center justify-between gap-3">
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm theo tên hoặc email..." aria-label="Tìm người dùng" className="min-h-11 w-full max-w-md rounded-lg border border-slate-300 bg-white px-3 text-sm" />
                <div className="flex items-center gap-3">
                    {isLoading && users.length > 0 && <LoadingState label="Đang tìm..." className="text-xs" />}
                    <span className="text-xs text-slate-500">{isLoading && !users.length ? "Đang tải..." : `${total} tài khoản`}</span>
                </div>
            </div>
            {loadError && users.length > 0 && (
                <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                    {loadError}
                </p>
            )}
            <div aria-busy={isLoading} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                {isLoading && !users.length ? (
                    <div className="p-8 text-center">
                        <LoadingState label="Đang tải danh sách tài khoản..." />
                    </div>
                ) : loadError && !users.length ? (
                    <div className="p-6 text-center space-y-3">
                        <p role="alert" className="text-sm text-rose-700">{loadError}</p>
                        <button
                            type="button"
                            onClick={() => { setLoadError(""); setReloadKey((k) => k + 1); }}
                            className="min-h-10 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                            Thử lại
                        </button>
                    </div>
                ) : !users.length ? (
                    <p className="p-6 text-center text-sm text-slate-500">Không có tài khoản phù hợp.</p>
                ) : (
                    <div className={`overflow-x-auto ${isLoading ? "opacity-60" : ""}`}>
                        <table className="w-full min-w-[800px] table-fixed text-left text-sm">
                            <colgroup>
                                <col />
                                <col className="w-36" />
                                <col className="w-32" />
                                <col className="w-72" />
                            </colgroup>
                            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                <tr>
                                    <th scope="col" className="px-4 py-3">Tài khoản</th>
                                    <th scope="col" className="px-4 py-3">Vai trò</th>
                                    <th scope="col" className="px-4 py-3">Trạng thái</th>
                                    <th scope="col" className="px-4 py-3 text-right">Thao tác</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {users.map((user) => {
                                    const isSelf = user.id === session?.user.id;
                                    const isRolePending = pendingKey === `role:${user.id}`;
                                    const isStatusPending = pendingKey === `status:${user.id}`;
                                    const isDeletePending = pendingKey === `delete:${user.id}`;
                                    return (
                                        <tr key={user.id} className="align-middle">
                                            <td className="px-4 py-3">
                                                <button type="button" onClick={() => setSelected(user)} className="block w-full min-w-0 text-left">
                                                    <p className="truncate text-sm font-semibold text-slate-900" title={user.fullName}>{user.fullName}{isSelf && <span className="font-normal text-slate-400"> (bạn)</span>}</p>
                                                    <p className="truncate text-xs text-slate-500" title={user.email}>{user.email}</p>
                                                </button>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex flex-col gap-1">
                                                    <select
                                                        value={user.role}
                                                        disabled={busy || isSelf}
                                                        aria-busy={isRolePending || undefined}
                                                        onChange={(event) => update(`role:${user.id}`, user, { role: event.target.value }, "Đã đổi vai trò.")}
                                                        aria-label={`Vai trò của ${user.fullName}`}
                                                        className="min-h-9 w-full rounded-lg border border-slate-300 px-2 text-xs disabled:opacity-60">
                                                        <option>User</option>
                                                        <option>Admin</option>
                                                    </select>
                                                    {isRolePending && (
                                                        <span role="status" className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                                                            <Spinner className="h-3 w-3" />
                                                            Đang lưu...
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className={`whitespace-nowrap text-xs font-medium ${user.statusCode === "active" ? "text-emerald-700" : "text-rose-700"}`}>{user.status}</span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex w-full gap-2">
                                                    <button
                                                        type="button"
                                                        disabled={busy || isSelf}
                                                        aria-busy={isStatusPending || undefined}
                                                        onClick={() => update(`status:${user.id}`, user, { status: user.statusCode === "active" ? "banned" : "active" }, user.statusCode === "active" ? "Đã khóa tài khoản." : "Đã mở khóa tài khoản.")}
                                                        className="min-h-11 flex-1 whitespace-nowrap rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 disabled:opacity-40">
                                                        {isStatusPending ? (
                                                            <span role="status" className="inline-flex items-center gap-1.5">
                                                                <Spinner className="h-3 w-3" />
                                                                {user.statusCode === "active" ? "Đang khóa..." : "Đang mở..."}
                                                            </span>
                                                        ) : (
                                                            user.statusCode === "active" ? "Khóa tài khoản" : "Mở khóa"
                                                        )}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={busy || isSelf}
                                                        aria-busy={isDeletePending || undefined}
                                                        onClick={() => window.confirm(`Xóa tài khoản ${user.email}?`) && run(`delete:${user.id}`, async () => { await adminApi.deleteUser(user.id); setSelected(null); return "Đã xóa tài khoản."; })}
                                                        className="min-h-11 flex-1 whitespace-nowrap rounded-lg border border-rose-200 px-3 text-xs font-semibold text-rose-700 disabled:opacity-40">
                                                        {isDeletePending ? (
                                                            <span role="status" className="inline-flex items-center gap-1.5">
                                                                <Spinner className="h-3 w-3" />
                                                                Đang xóa...
                                                            </span>
                                                        ) : (
                                                            "Xóa"
                                                        )}
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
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
