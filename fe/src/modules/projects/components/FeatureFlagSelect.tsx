import { useEffect, useState } from "react";
import { errorMessage, flagsApi } from "../../../shared/api";
import type { FeatureFlag, TaskFeatureFlag } from "../projects";

interface FeatureFlagSelectProps {
    id?: string;
    projectId: string;
    /** id flag đang chọn, '' = không gắn flag */
    value: string;
    onChange: (flagId: string) => void;
    /** Flag task đang gắn sẵn: vẫn giữ được dù flag đã bị tắt hoặc đã xóa. */
    currentFlag?: TaskFeatureFlag | null;
    /** Đổi giá trị để tải lại danh sách flag (vd: sau khi bật/tắt flag). */
    reloadKey?: number;
    disabled?: boolean;
    className?: string;
}

/**
 * Chọn feature flag của dự án cho công việc. Chỉ hiển thị tên flag (không hiển thị key).
 * Flag đang tắt vẫn được liệt kê nhưng không chọn được; flag đã xóa không được liệt kê
 * (trừ flag task đang gắn sẵn).
 */
export function FeatureFlagSelect({
    id,
    projectId,
    value,
    onChange,
    currentFlag = null,
    reloadKey = 0,
    disabled,
    className,
}: FeatureFlagSelectProps) {
    const [result, setResult] = useState<{
        projectId: string;
        flags: FeatureFlag[];
        error: string;
    } | null>(null);
    const [retry, setRetry] = useState(0);

    useEffect(() => {
        let cancelled = false;
        flagsApi
            .list(projectId)
            .then((flags) => {
                if (!cancelled) setResult({ projectId, flags, error: "" });
            })
            .catch((err) => {
                if (!cancelled)
                    setResult({
                        projectId,
                        flags: [],
                        error: errorMessage(err),
                    });
            });
        return () => {
            cancelled = true;
        };
    }, [projectId, reloadKey, retry]);

    const current = result?.projectId === projectId ? result : null;
    const currentFlagId = currentFlag?.id ?? null;
    const listed = current?.flags ?? [];
    // Flag đang gắn đã bị xóa -> không có trong danh sách, thêm vào để giữ được lựa chọn
    const flags: Pick<FeatureFlag, "id" | "name" | "enabled">[] =
        currentFlag &&
        current &&
        !listed.some((flag) => flag.id === currentFlag.id)
            ? [...listed, currentFlag]
            : listed;
    const selected = flags.find((flag) => flag.id === value);
    const selectedIsBlocked = Boolean(
        selected && !selected.enabled && selected.id !== currentFlagId,
    );

    if (current?.error) {
        return (
            <div className="mt-1.5 space-y-2">
                <p role="alert" className="text-sm text-rose-700">
                    Không thể tải title flag. {current.error}
                </p>
                <button
                    type="button"
                    onClick={() => {
                        setResult(null);
                        setRetry((count) => count + 1);
                    }}
                    className="min-h-9 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                    Thử lại
                </button>
            </div>
        );
    }

    return (
        <>
            <select
                id={id}
                value={current ? value : ""}
                disabled={disabled || !current}
                aria-busy={!current || undefined}
                onChange={(event) => onChange(event.target.value)}
                className={className}>
                <option value="">
                    {current
                        ? "Không gắn title flag"
                        : "Đang tải title flag..."}
                </option>
                {flags.map((flag) => {
                    const blocked = !flag.enabled && flag.id !== currentFlagId;
                    return (
                        <option
                            key={flag.id}
                            value={flag.id}
                            disabled={blocked}>
                            {flag.name}
                        </option>
                    );
                })}
            </select>
            {selectedIsBlocked && (
                <p role="alert" className="mt-1 text-xs text-rose-700">
                    Title flag này vừa bị tắt, vui lòng chọn flag khác.
                </p>
            )}
            {current && !listed.length && (
                <p className="mt-1 text-xs text-slate-500">
                    Dự án chưa có title flag nào.
                </p>
            )}
        </>
    );
}

/**
 * Tag feature flag trên công việc: chỉ hiện tên.
 * Flag đang tắt: hiển thị mờ. Flag đã xóa: hiển thị mờ và gạch ngang.
 */
export function FeatureFlagBadge({
    flag,
    className = "",
}: {
    flag: TaskFeatureFlag | null | undefined;
    className?: string;
}) {
    if (!flag) return null;
    const faded = flag.deleted || !flag.enabled;
    return (
        <span
            title={flag.name}
            className={`inline-flex max-w-full items-center gap-1 truncate rounded bg-violet-50 px-1.5 py-0.5 text-xs font-medium text-violet-800 ${faded ? "opacity-50" : ""} ${className}`}>
            <span aria-hidden="true">⚑</span>
            <span className={`truncate ${flag.deleted ? "line-through" : ""}`}>
                {flag.name}
            </span>
        </span>
    );
}
