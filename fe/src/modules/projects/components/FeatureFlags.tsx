import {
    useCallback,
    useEffect,
    useRef,
    useState,
    type FormEvent,
} from "react";
import { errorMessage, flagsApi } from "../../../shared/api";
import {
    LoadingState,
    Spinner,
} from "../../../shared/components/LoadingIndicator";
import type { FeatureFlag } from "../projects";

interface FeatureFlagsProps {
    projectId: string;
    /** owner / quản lý: tạo, xóa */
    canManage: boolean;
    /** thành viên (trừ người xem): bật/tắt, sửa */
    canEdit: boolean;
    /** Gọi sau khi tạo / bật-tắt / xóa flag để màn hình cha tải lại công việc và ô chọn flag. */
    onChanged?: () => void;
}

export function FeatureFlags({
    projectId,
    canManage,
    canEdit,
    onChanged,
}: FeatureFlagsProps) {
    const [flags, setFlags] = useState<FeatureFlag[]>([]);
    const [loadedProjectId, setLoadedProjectId] = useState<string | null>(null);
    const [loadError, setLoadError] = useState("");
    const [error, setError] = useState("");
    const [pendingKey, setPendingKey] = useState<string | null>(null);
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const requestIdRef = useRef(0);
    const isInitialLoading = loadedProjectId !== projectId;
    const busy = pendingKey !== null;

    const load = useCallback(() => {
        const reqId = ++requestIdRef.current;
        return flagsApi
            .list(projectId)
            .then((data) => {
                if (requestIdRef.current !== reqId) return;
                setFlags(data);
                setLoadError("");
                setLoadedProjectId(projectId);
            })
            .catch((err) => {
                if (requestIdRef.current !== reqId) return;
                setLoadError(errorMessage(err));
                setLoadedProjectId(projectId);
            });
    }, [projectId]);

    useEffect(() => {
        load();
        return () => {
            requestIdRef.current += 1;
        };
    }, [load]);

    const run = async (actionKey: string, action: () => Promise<unknown>) => {
        if (busy) return false;
        setPendingKey(actionKey);
        setError("");
        try {
            await action();
            await load();
            onChanged?.();
            return true;
        } catch (err) {
            setError(errorMessage(err));
            return false;
        } finally {
            setPendingKey(null);
        }
    };

    const create = async (event: FormEvent) => {
        event.preventDefault();
        if (!name.trim()) return setError("Vui lòng nhập tên title flag.");
        // key do backend tự sinh từ tên và chỉ lưu trong CSDL
        if (
            await run("create", () =>
                flagsApi.create(projectId, { name: name.trim(), description }),
            )
        ) {
            setName("");
            setDescription("");
        }
    };

    return (
        <section
            aria-labelledby="feature-flag-title"
            aria-busy={isInitialLoading || busy}
            className="rounded-lg border border-slate-200 bg-white p-4">
            <h2
                id="feature-flag-title"
                className="text-base font-semibold text-slate-950">
                Title flag
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
                {canManage
                    ? "Bạn có thể tạo, bật/tắt và xóa flag."
                    : canEdit
                      ? "Bạn có thể bật/tắt và sửa flag."
                      : "Bạn chỉ có quyền xem."}{" "}
                Flag đang tắt hoặc đã xóa không thể chọn khi tạo công việc mới;
                công việc đã gắn flag vẫn được giữ nguyên.
            </p>
            {error && (
                <p
                    role="alert"
                    className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                    {error}
                </p>
            )}
            {loadError && flags.length > 0 && (
                <p
                    role="alert"
                    className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                    {loadError}
                </p>
            )}

            {canManage && (
                <form
                    onSubmit={create}
                    aria-busy={pendingKey === "create"}
                    className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                    <input
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        placeholder="Tên title flag"
                        aria-label="Tên feature flag"
                        maxLength={200}
                        required
                        className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm"
                    />
                    <input
                        value={description}
                        onChange={(event) => setDescription(event.target.value)}
                        placeholder="Mô tả"
                        aria-label="Mô tả"
                        className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm"
                    />
                    <button
                        type="submit"
                        disabled={busy}
                        aria-busy={pendingKey === "create" || undefined}
                        className="min-h-11 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white disabled:opacity-60">
                        {pendingKey === "create" ? (
                            <span
                                role="status"
                                className="inline-flex items-center gap-1.5">
                                <Spinner className="h-3.5 w-3.5" />
                                Đang thêm...
                            </span>
                        ) : (
                            "Thêm"
                        )}
                    </button>
                </form>
            )}

            <ul className="mt-3 divide-y divide-slate-100">
                {isInitialLoading ? (
                    <li className="py-4 text-center">
                        <LoadingState label="Đang tải title flag..." />
                    </li>
                ) : loadError && !flags.length ? (
                    <li className="py-4 text-center space-y-2">
                        <p role="alert" className="text-sm text-rose-700">
                            {loadError}
                        </p>
                        <button
                            type="button"
                            onClick={() => {
                                setLoadedProjectId(null);
                                setLoadError("");
                                load();
                            }}
                            className="min-h-9 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                            Thử lại
                        </button>
                    </li>
                ) : !flags.length ? (
                    <li className="py-3 text-sm text-slate-500">
                        Chưa có title flag nào.
                    </li>
                ) : (
                    flags.map((flag) => {
                        const isToggling = pendingKey === `toggle:${flag.id}`;
                        const isRemoving = pendingKey === `remove:${flag.id}`;
                        return (
                            <li
                                key={flag.id}
                                className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                                <div className="min-w-0">
                                    <p className="text-sm font-medium text-slate-900">
                                        {flag.name}
                                    </p>
                                    {flag.description && (
                                        <p className="text-xs text-slate-500">
                                            {flag.description}
                                        </p>
                                    )}
                                </div>
                                <div className="flex items-center gap-2">
                                    <label
                                        className={`inline-flex items-center gap-2 text-sm ${!canEdit || busy ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}>
                                        <input
                                            type="checkbox"
                                            checked={flag.enabled}
                                            disabled={!canEdit || busy}
                                            onChange={() =>
                                                run(`toggle:${flag.id}`, () =>
                                                    flagsApi.update(
                                                        projectId,
                                                        flag.id,
                                                        {
                                                            enabled:
                                                                !flag.enabled,
                                                        },
                                                    ),
                                                )
                                            }
                                            className="h-5 w-5 accent-blue-600"
                                        />
                                        <span
                                            className={
                                                flag.enabled
                                                    ? "font-semibold text-emerald-700"
                                                    : "text-slate-500"
                                            }>
                                            {flag.enabled ? "Bật" : "Tắt"}
                                        </span>
                                    </label>
                                    {isToggling && (
                                        <span
                                            role="status"
                                            className="inline-flex items-center gap-1 text-xs text-slate-500">
                                            <Spinner className="h-3 w-3" />
                                            Đang lưu...
                                        </span>
                                    )}
                                    {canManage && (
                                        <button
                                            type="button"
                                            disabled={busy}
                                            aria-busy={isRemoving || undefined}
                                            onClick={() =>
                                                window.confirm(
                                                    `Xóa flag "${flag.name}"? Các công việc đang gắn flag này vẫn được giữ nguyên.`,
                                                ) &&
                                                run(`remove:${flag.id}`, () =>
                                                    flagsApi.remove(
                                                        projectId,
                                                        flag.id,
                                                    ),
                                                )
                                            }
                                            className="min-h-9 rounded-lg border border-rose-200 px-2 text-xs font-semibold text-rose-700 disabled:opacity-50">
                                            {isRemoving ? (
                                                <span
                                                    role="status"
                                                    className="inline-flex items-center gap-1">
                                                    <Spinner className="h-3 w-3" />
                                                    Đang xóa...
                                                </span>
                                            ) : (
                                                "Xóa"
                                            )}
                                        </button>
                                    )}
                                </div>
                            </li>
                        );
                    })
                )}
            </ul>
        </section>
    );
}
