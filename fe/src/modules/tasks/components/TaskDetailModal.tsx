import {
    useCallback,
    useEffect,
    useRef,
    useState,
    type FormEvent,
} from "react";
import { errorMessage, projectsApi, tasksApi } from "../../../shared/api";
import {
    LoadingState,
    Spinner,
} from "../../../shared/components/LoadingIndicator";
import {
    FeatureFlagBadge,
    FeatureFlagSelect,
} from "../../projects/components/FeatureFlagSelect";
import {
    formatDate,
    STATUS_STYLES,
    TASK_PRIORITIES,
    TASK_STATUSES,
    type ProjectMember,
    type ProjectTask,
    type TaskPriority,
    type TaskStatus,
} from "../../projects/projects";

interface TaskDetailModalProps {
    taskId: string;
    onClose: () => void;
    /** Gọi sau mỗi thay đổi để màn hình cha tải lại dữ liệu. */
    onChanged: (message?: string) => void;
    /** Tăng khi danh sách feature flag thay đổi để tải lại ô chọn flag. */
    flagsVersion?: number;
}

const FIELD =
    "mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100";

export function TaskDetailModal({
    taskId,
    onClose,
    onChanged,
    flagsVersion = 0,
}: TaskDetailModalProps) {
    const [task, setTask] = useState<ProjectTask | null>(null);
    const [loadedTaskId, setLoadedTaskId] = useState<string | null>(null);
    const [loadError, setLoadError] = useState("");
    const [membersResult, setMembersResult] = useState<{
        projectId: string;
        members: ProjectMember[];
        error: string;
    } | null>(null);
    const [membersRetry, setMembersRetry] = useState(0);
    const [error, setError] = useState("");
    const [editing, setEditing] = useState(false);
    const [pendingAction, setPendingAction] = useState<string | null>(null);
    const [newTodo, setNewTodo] = useState("");
    const [form, setForm] = useState({
        title: "",
        description: "",
        status: "Cần làm" as TaskStatus,
        priority: "Trung bình" as TaskPriority,
        dueDate: "",
        assigneeIds: [] as string[],
        featureFlagId: "",
    });
    const requestIdRef = useRef(0);

    const loadTask = useCallback((targetTaskId: string) => {
        const reqId = ++requestIdRef.current;
        return tasksApi
            .get(targetTaskId)
            .then((loaded) => {
                if (requestIdRef.current !== reqId) return;
                setTask(loaded);
                setLoadError("");
                setLoadedTaskId(targetTaskId);
            })
            .catch((err) => {
                if (requestIdRef.current !== reqId) return;
                setLoadError(errorMessage(err));
                setLoadedTaskId(targetTaskId);
            });
    }, []);

    useEffect(() => {
        loadTask(taskId);
        return () => {
            requestIdRef.current += 1;
        };
    }, [taskId, loadTask]);

    const currentTask = task?.id === taskId ? task : null;
    const projectId = currentTask?.projectId;
    const currentMembers =
        membersResult?.projectId === projectId ? membersResult : null;

    useEffect(() => {
        if (!projectId) return;
        let cancelled = false;
        projectsApi
            .members(projectId)
            .then((members) => {
                if (!cancelled)
                    setMembersResult({ projectId, members, error: "" });
            })
            .catch((err) => {
                if (!cancelled)
                    setMembersResult({
                        projectId,
                        members: [],
                        error: errorMessage(err),
                    });
            });
        return () => {
            cancelled = true;
        };
    }, [projectId, membersRetry]);

    const isLoading = loadedTaskId !== taskId;
    const busy = pendingAction !== null;
    const canEdit = currentTask?.permissions?.canEdit ?? false;

    const run = async (
        actionKey: string,
        action: () => Promise<unknown>,
        message?: string,
    ) => {
        if (busy) return false;
        setPendingAction(actionKey);
        setError("");
        try {
            await action();
            setTask(await tasksApi.get(taskId));
            onChanged(message);
            return true;
        } catch (err) {
            setError(errorMessage(err));
            return false;
        } finally {
            setPendingAction(null);
        }
    };

    const startEdit = () => {
        if (!currentTask) return;
        setForm({
            title: currentTask.title,
            description: currentTask.description,
            status: currentTask.status,
            priority: currentTask.priority,
            dueDate: currentTask.dueDate,
            assigneeIds: currentTask.assigneeIds,
            featureFlagId: currentTask.featureFlagId ?? "",
        });
        setEditing(true);
    };

    const save = async (event: FormEvent) => {
        event.preventDefault();
        if (!form.title.trim()) return setError("Vui lòng nhập tên công việc.");
        const ok = await run(
            "save",
            () =>
                tasksApi.update(taskId, {
                    ...form,
                    dueDate: form.dueDate || null,
                    featureFlagId: form.featureFlagId || null,
                }),
            "Đã cập nhật công việc.",
        );
        if (ok) setEditing(false);
    };

    const remove = async () => {
        if (busy) return;
        if (!window.confirm("Bạn có chắc muốn xóa công việc này?")) return;
        setPendingAction("delete");
        setError("");
        try {
            await tasksApi.remove(taskId);
            onChanged("Đã xóa công việc.");
            onClose();
        } catch (err) {
            setError(errorMessage(err));
            setPendingAction(null);
        }
    };

    const addTodo = async (event: FormEvent) => {
        event.preventDefault();
        if (!newTodo.trim()) return;
        if (
            await run("todo-add", () =>
                tasksApi.addTodo(taskId, newTodo.trim()),
            )
        )
            setNewTodo("");
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Chi tiết công việc"
            onClick={onClose}>
            <div
                className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-5 sm:p-6"
                onClick={(event) => event.stopPropagation()}>
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                            {currentTask?.projectTitle ?? "Công việc"}
                        </p>
                        <h2 className="mt-1 text-lg font-semibold text-slate-950">
                            {isLoading && !currentTask
                                ? "Đang tải công việc..."
                                : loadError && !currentTask
                                  ? "Không thể tải công việc"
                                  : (currentTask?.title ?? "Công việc")}
                        </h2>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="min-h-11 px-2 text-sm font-semibold text-slate-500 hover:text-slate-900">
                        Đóng
                    </button>
                </div>

                {isLoading && !currentTask && (
                    <div className="py-10 text-center" aria-busy="true">
                        <LoadingState label="Đang tải chi tiết công việc..." />
                    </div>
                )}

                {!isLoading && loadError && !currentTask && (
                    <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-4 space-y-3">
                        <p role="alert" className="text-sm text-rose-700">
                            {loadError}
                        </p>
                        <button
                            type="button"
                            onClick={() => {
                                setLoadedTaskId(null);
                                setLoadError("");
                                loadTask(taskId);
                            }}
                            className="min-h-10 rounded-lg border border-rose-300 bg-white px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50">
                            Thử lại
                        </button>
                    </div>
                )}

                {error && (
                    <p
                        role="alert"
                        className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                        {error}
                    </p>
                )}

                {currentTask && !editing && (
                    <>
                        <div className="mt-4 grid gap-3 rounded-lg bg-slate-50 p-4 text-sm sm:grid-cols-2">
                            <p>
                                <span className="text-slate-500">
                                    Trạng thái:{" "}
                                </span>
                                <span
                                    className={`rounded px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[currentTask.status]}`}>
                                    {currentTask.status}
                                </span>
                            </p>
                            <p>
                                <span className="text-slate-500">
                                    Ưu tiên:{" "}
                                </span>
                                {currentTask.priority}
                            </p>
                            <p>
                                <span className="text-slate-500">Hạn: </span>
                                {formatDate(currentTask.dueDate)}
                            </p>
                            <p>
                                <span className="text-slate-500">
                                    Người tạo:{" "}
                                </span>
                                {currentTask.createdBy ?? "—"}
                            </p>
                            <p className="sm:col-span-2">
                                <span className="text-slate-500">
                                    Phụ trách:{" "}
                                </span>
                                {currentTask.assignee || "Chưa giao"}
                            </p>
                            <p className="sm:col-span-2">
                                <span className="text-slate-500">
                                    Title flag:{" "}
                                </span>
                                {currentTask.featureFlag ? (
                                    <FeatureFlagBadge
                                        flag={currentTask.featureFlag}
                                    />
                                ) : (
                                    "Không gắn"
                                )}
                            </p>
                            {currentTask.completedAt && (
                                <p className="sm:col-span-2">
                                    <span className="text-slate-500">
                                        Hoàn thành lúc:{" "}
                                    </span>
                                    {new Date(
                                        currentTask.completedAt,
                                    ).toLocaleString("vi-VN")}
                                </p>
                            )}
                        </div>
                        <p className="mt-4 whitespace-pre-wrap text-sm text-slate-700">
                            {currentTask.description || "Chưa có mô tả."}
                        </p>

                        {canEdit && (
                            <div className="mt-4 flex flex-wrap items-center gap-2">
                                <label className="text-sm text-slate-600">
                                    Chuyển trạng thái:
                                </label>
                                <select
                                    value={currentTask.status}
                                    disabled={busy}
                                    aria-busy={
                                        pendingAction === "status" || undefined
                                    }
                                    onChange={(event) =>
                                        run(
                                            "status",
                                            () =>
                                                tasksApi.update(taskId, {
                                                    status: event.target
                                                        .value as TaskStatus,
                                                }),
                                            "Đã cập nhật trạng thái.",
                                        )
                                    }
                                    className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm disabled:opacity-60">
                                    {TASK_STATUSES.map((status) => (
                                        <option key={status}>{status}</option>
                                    ))}
                                </select>
                                {pendingAction === "status" && (
                                    <LoadingState
                                        label="Đang cập nhật..."
                                        className="text-xs"
                                    />
                                )}
                            </div>
                        )}

                        <section className="mt-5">
                            <h3 className="text-sm font-semibold text-slate-900">
                                Checklist (
                                {
                                    currentTask.todos.filter(
                                        (todo) => todo.isDone,
                                    ).length
                                }
                                /{currentTask.todos.length})
                            </h3>
                            <ul className="mt-2 space-y-1">
                                {currentTask.todos.map((todo) => {
                                    const isToggling =
                                        pendingAction ===
                                        `todo-toggle:${todo.id}`;
                                    const isRemoving =
                                        pendingAction ===
                                        `todo-remove:${todo.id}`;
                                    return (
                                        <li
                                            key={todo.id}
                                            className="flex items-center justify-between gap-2 rounded-md px-2 py-1 hover:bg-slate-50">
                                            <label className="flex items-center gap-2 text-sm text-slate-700">
                                                <input
                                                    type="checkbox"
                                                    checked={todo.isDone}
                                                    disabled={!canEdit || busy}
                                                    onChange={() =>
                                                        run(
                                                            `todo-toggle:${todo.id}`,
                                                            () =>
                                                                tasksApi.updateTodo(
                                                                    taskId,
                                                                    todo.id,
                                                                    {
                                                                        isDone: !todo.isDone,
                                                                    },
                                                                ),
                                                        )
                                                    }
                                                    className="h-4 w-4 accent-blue-600"
                                                />
                                                <span
                                                    className={
                                                        todo.isDone
                                                            ? "text-slate-400 line-through"
                                                            : ""
                                                    }>
                                                    {todo.content}
                                                </span>
                                                {isToggling && (
                                                    <span
                                                        role="status"
                                                        className="inline-flex items-center gap-1 text-xs text-slate-500">
                                                        <Spinner className="h-3 w-3" />
                                                        Đang lưu...
                                                    </span>
                                                )}
                                            </label>
                                            {canEdit && (
                                                <button
                                                    type="button"
                                                    disabled={busy}
                                                    aria-busy={
                                                        isRemoving || undefined
                                                    }
                                                    onClick={() =>
                                                        run(
                                                            `todo-remove:${todo.id}`,
                                                            () =>
                                                                tasksApi.removeTodo(
                                                                    taskId,
                                                                    todo.id,
                                                                ),
                                                        )
                                                    }
                                                    className="text-xs text-rose-600 hover:underline disabled:opacity-50">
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
                                        </li>
                                    );
                                })}
                                {!currentTask.todos.length && (
                                    <li className="text-sm text-slate-500">
                                        Chưa có mục nào.
                                    </li>
                                )}
                            </ul>
                            {canEdit && (
                                <form
                                    onSubmit={addTodo}
                                    aria-busy={pendingAction === "todo-add"}
                                    className="mt-2 flex gap-2">
                                    <input
                                        value={newTodo}
                                        disabled={busy}
                                        onChange={(event) =>
                                            setNewTodo(event.target.value)
                                        }
                                        placeholder="Thêm công việc con..."
                                        className="min-h-11 flex-1 rounded-lg border border-slate-300 px-3 text-sm disabled:bg-slate-50 disabled:opacity-60"
                                    />
                                    <button
                                        type="submit"
                                        disabled={busy}
                                        aria-busy={
                                            pendingAction === "todo-add" ||
                                            undefined
                                        }
                                        className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm font-semibold disabled:opacity-50">
                                        {pendingAction === "todo-add" ? (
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
                        </section>

                        <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4">
                            {currentTask.permissions?.canDelete && (
                                <button
                                    type="button"
                                    disabled={busy}
                                    aria-busy={
                                        pendingAction === "delete" || undefined
                                    }
                                    onClick={remove}
                                    className="min-h-11 rounded-lg border border-rose-200 px-4 text-sm font-semibold text-rose-700 disabled:opacity-50">
                                    {pendingAction === "delete" ? (
                                        <span
                                            role="status"
                                            className="inline-flex items-center gap-1.5">
                                            <Spinner className="h-3.5 w-3.5" />
                                            Đang xóa...
                                        </span>
                                    ) : (
                                        "Xóa công việc"
                                    )}
                                </button>
                            )}
                            {canEdit && (
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={startEdit}
                                    className="min-h-11 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white disabled:opacity-50">
                                    Sửa công việc
                                </button>
                            )}
                        </div>
                    </>
                )}

                {currentTask && editing && (
                    <form
                        onSubmit={save}
                        aria-busy={pendingAction === "save"}
                        className="mt-4 space-y-3">
                        <label className="block text-sm">
                            Tên công việc
                            <input
                                value={form.title}
                                onChange={(event) =>
                                    setForm({
                                        ...form,
                                        title: event.target.value,
                                    })
                                }
                                className={FIELD}
                                required
                            />
                        </label>
                        <label className="block text-sm">
                            Mô tả
                            <textarea
                                value={form.description}
                                onChange={(event) =>
                                    setForm({
                                        ...form,
                                        description: event.target.value,
                                    })
                                }
                                className={`${FIELD} min-h-24 p-3`}
                            />
                        </label>
                        <div className="grid gap-3 sm:grid-cols-3">
                            <label className="block text-sm">
                                Trạng thái
                                <select
                                    value={form.status}
                                    onChange={(event) =>
                                        setForm({
                                            ...form,
                                            status: event.target
                                                .value as TaskStatus,
                                        })
                                    }
                                    className={FIELD}>
                                    {TASK_STATUSES.map((status) => (
                                        <option key={status}>{status}</option>
                                    ))}
                                </select>
                            </label>
                            <label className="block text-sm">
                                Ưu tiên
                                <select
                                    value={form.priority}
                                    onChange={(event) =>
                                        setForm({
                                            ...form,
                                            priority: event.target
                                                .value as TaskPriority,
                                        })
                                    }
                                    className={FIELD}>
                                    {TASK_PRIORITIES.map((priority) => (
                                        <option key={priority}>
                                            {priority}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className="block text-sm">
                                Hạn hoàn thành
                                <input
                                    type="date"
                                    value={form.dueDate}
                                    onChange={(event) =>
                                        setForm({
                                            ...form,
                                            dueDate: event.target.value,
                                        })
                                    }
                                    className={FIELD}
                                />
                            </label>
                        </div>
                        <div className="text-sm">
                            <label htmlFor="edit-task-feature-flag">
                                Title flag
                            </label>
                            <FeatureFlagSelect
                                id="edit-task-feature-flag"
                                projectId={currentTask.projectId}
                                value={form.featureFlagId}
                                onChange={(featureFlagId) =>
                                    setForm({ ...form, featureFlagId })
                                }
                                currentFlag={currentTask.featureFlag}
                                reloadKey={flagsVersion}
                                className={FIELD}
                            />
                        </div>
                        <fieldset>
                            <legend className="text-sm">
                                Người được phân công
                            </legend>
                            {!currentMembers ? (
                                <LoadingState
                                    label="Đang tải danh sách thành viên..."
                                    className="mt-1 text-xs"
                                />
                            ) : currentMembers.error ? (
                                <div className="mt-1 space-y-2">
                                    <p
                                        role="alert"
                                        className="text-sm text-rose-700">
                                        Không thể tải danh sách thành viên.{" "}
                                        {currentMembers.error}
                                    </p>
                                    <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => {
                                            setMembersResult(null);
                                            setMembersRetry(
                                                (count) => count + 1,
                                            );
                                        }}
                                        className="min-h-10 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                                        Thử lại
                                    </button>
                                </div>
                            ) : currentMembers.members.length === 0 ? (
                                <p className="mt-1 text-sm text-slate-500">
                                    Chưa có thành viên.
                                </p>
                            ) : (
                                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                                    {currentMembers.members.map((member) => (
                                        <label
                                            key={member.id}
                                            className="inline-flex min-h-9 items-center gap-1.5 text-sm">
                                            <input
                                                type="checkbox"
                                                checked={form.assigneeIds.includes(
                                                    member.id,
                                                )}
                                                onChange={(event) =>
                                                    setForm({
                                                        ...form,
                                                        assigneeIds: event
                                                            .target.checked
                                                            ? [
                                                                  ...form.assigneeIds,
                                                                  member.id,
                                                              ]
                                                            : form.assigneeIds.filter(
                                                                  (id) =>
                                                                      id !==
                                                                      member.id,
                                                              ),
                                                    })
                                                }
                                                className="accent-blue-600"
                                            />
                                            {member.fullName}
                                        </label>
                                    ))}
                                </div>
                            )}
                        </fieldset>
                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => setEditing(false)}
                                className="min-h-11 rounded-lg border px-4 text-sm disabled:opacity-50">
                                Hủy
                            </button>
                            <button
                                type="submit"
                                disabled={busy}
                                aria-busy={
                                    pendingAction === "save" || undefined
                                }
                                className="min-h-11 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white disabled:opacity-60">
                                {pendingAction === "save" ? (
                                    <span
                                        role="status"
                                        className="inline-flex items-center gap-1.5">
                                        <Spinner className="h-3.5 w-3.5" />
                                        Đang lưu...
                                    </span>
                                ) : (
                                    "Lưu"
                                )}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}
