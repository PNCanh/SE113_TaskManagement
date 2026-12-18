import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { errorMessage, projectsApi, tasksApi } from "../../../shared/api";
import { LoadingState, Spinner } from "../../../shared/components/LoadingIndicator";
import { useSyncEvents, useSyncSnapshot } from "../../../shared/sync/syncQueue";
import { CreateTask } from "../../projects/components/CreateTask";
import { FeatureFlagBadge } from "../../projects/components/FeatureFlagSelect";
import {
    formatDate,
    STATUS_STYLES,
    TASK_PRIORITIES,
    TASK_STATUSES,
    type Project,
    type ProjectTask,
    type TaskInput,
    type UserSummary,
} from "../../projects/projects";
import { taskStatusSync, withPendingStatus } from "../taskStatusSync";
import { TaskDetailModal } from "./TaskDetailModal";

interface TaskManagementProps {
    projects: Project[];
    /** Gọi sau khi có thay đổi để cập nhật dự án + hiện thông báo. */
    onChanged: (message?: string) => void;
    /** Lọc sẵn theo người phụ trách (vd. mở từ kết quả tìm kiếm). */
    initialAssigneeId?: string;
}

const PAGE_SIZE = 10;
const SELECT = "min-h-11 rounded-lg border border-slate-300 px-3 text-sm";

export function TaskManagement({ projects, onChanged, initialAssigneeId }: TaskManagementProps) {
    const [query, setQuery] = useState("");
    const [debouncedQuery, setDebouncedQuery] = useState("");
    const [projectFilter, setProjectFilter] = useState("all");
    const [statusFilter, setStatusFilter] = useState("all");
    const [priorityFilter, setPriorityFilter] = useState("all");
    const [assignee, setAssignee] = useState(initialAssigneeId ?? "all");
    const [due, setDue] = useState("all");
    const [sort, setSort] = useState("due");
    const [mine, setMine] = useState(false);
    const [page, setPage] = useState(1);
    const [createProjectId, setCreateProjectId] = useState("");
    const [openTaskId, setOpenTaskId] = useState<string | null>(null);
    const [rows, setRows] = useState<ProjectTask[]>([]);
    const [meta, setMeta] = useState({ total: 0, pageCount: 1 });
    const [loadedKey, setLoadedKey] = useState<string | null>(null);
    const [error, setError] = useState("");
    const [reloadKey, setReloadKey] = useState(0);
    const requestIdRef = useRef(0);

    const requestKey = JSON.stringify([debouncedQuery, projectFilter, statusFilter, priorityFilter, assignee, due, mine, sort, page, reloadKey]);
    const isLoading = loadedKey !== requestKey || query !== debouncedQuery;

    const activeProjects = projects.filter((project) => !project.archived && project.myRole !== "viewer");

    // Danh sách người phụ trách = thành viên của các dự án
    const people = useMemo(() => {
        const map = new Map<string, UserSummary>();
        projects.forEach((project) => project.memberList.forEach((member) => map.set(member.id, member)));
        return [...map.values()].sort((a, b) => a.fullName.localeCompare(b.fullName));
    }, [projects]);

    useEffect(() => {
        const timer = setTimeout(() => setDebouncedQuery(query), 300);
        return () => clearTimeout(timer);
    }, [query]);

    useEffect(() => {
        let cancelled = false;
        const reqId = ++requestIdRef.current;
        tasksApi
            .list({
                q: debouncedQuery,
                projectId: projectFilter,
                status: statusFilter,
                priority: priorityFilter,
                assigneeId: assignee,
                due: due === "soon" ? "upcoming" : due === "all" ? undefined : due,
                mine: mine || undefined,
                sort,
                page,
                pageSize: PAGE_SIZE,
            })
            .then((result) => {
                if (cancelled || requestIdRef.current !== reqId) return;
                setRows(result.data);
                setMeta({ total: result.meta.total, pageCount: result.meta.pageCount ?? 1 });
                setError("");
                setLoadedKey(requestKey);
            })
            .catch((err) => {
                if (cancelled || requestIdRef.current !== reqId) return;
                setError(errorMessage(err));
                setLoadedKey(requestKey);
            });
        return () => {
            cancelled = true;
            requestIdRef.current += 1;
        };
    }, [requestKey, debouncedQuery, projectFilter, statusFilter, priorityFilter, assignee, due, mine, sort, page, reloadKey]);

    const reload = useCallback(
        (message?: string) => {
            setReloadKey((key) => key + 1);
            onChanged(message);
        },
        [onChanged],
    );

    // Trạng thái chưa được server xác nhận được phủ lên danh sách: bấm là đổi ngay, không chờ API.
    const pendingStatus = useSyncSnapshot(taskStatusSync);
    const displayRows = useMemo(() => withPendingStatus(rows, pendingStatus), [rows, pendingStatus]);

    useSyncEvents(taskStatusSync, (event) => {
        if (event.type === "confirmed" || event.type === "rejected") {
            const status = event.type === "confirmed" ? event.value : event.restored;
            setRows((current) => current.map((item) => (item.id === event.key ? { ...item, status } : item)));
            if (event.type === "rejected") {
                const title = rows.find((item) => item.id === event.key)?.title ?? "công việc";
                setError(`Không thể cập nhật "${title}": ${errorMessage(event.error)}`);
            }
        } else {
            reload(); // tải lại 1 lần khi mọi thay đổi đã lưu xong
        }
    });

    /** Bấm nhiều lần liên tiếp chỉ gửi trạng thái cuối cùng; bấm 2 lần (đổi rồi đổi lại) thì không gửi gì. */
    const toggleTaskStatus = (task: ProjectTask) => {
        const serverStatus = rows.find((item) => item.id === task.id)?.status ?? task.status;
        setError("");
        taskStatusSync.set(task.id, task.status === "Hoàn thành" ? "Cần làm" : "Hoàn thành", serverStatus);
    };

    const createTask = async (input: TaskInput) => {
        await projectsApi.createTask(createProjectId, input);
        setCreateProjectId("");
        reload("Đã tạo và phân công công việc.");
    };

    const setFilter = <T,>(setter: (value: T) => void) => (value: T) => {
        setter(value);
        setPage(1);
    };

    return (
        <section aria-labelledby="task-management-title" className="space-y-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h1 id="task-management-title" className="text-2xl font-semibold tracking-tight text-slate-950">
                        Quản lý công việc
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Tìm kiếm, lọc và cập nhật công việc trong các dự án bạn tham gia.
                    </p>
                </div>
                <button
                    type="button"
                    disabled={!activeProjects.length}
                    title={activeProjects.length ? undefined : "Bạn cần tham gia một dự án đang hoạt động"}
                    onClick={() => setCreateProjectId(activeProjects[0]?.id ?? "")}
                    className="min-h-11 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white disabled:opacity-50">
                    + Tạo công việc
                </button>
            </div>

            {createProjectId && (
                <div>
                    <label htmlFor="create-task-project" className="text-sm font-medium text-slate-800">
                        Dự án chứa công việc
                    </label>
                    <select
                        id="create-task-project"
                        value={createProjectId}
                        onChange={(event) => setCreateProjectId(event.target.value)}
                        className="ml-3 min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm">
                        {activeProjects.map((project) => (
                            <option key={project.id} value={project.id}>
                                {project.title}
                            </option>
                        ))}
                    </select>
                    <div className="mt-3">
                        <CreateTask
                            key={createProjectId}
                            projectId={createProjectId}
                            members={projects.find((project) => project.id === createProjectId)?.memberList ?? []}
                            onCancel={() => setCreateProjectId("")}
                            onCreate={createTask}
                        />
                    </div>
                </div>
            )}

            <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-4">
                <input
                    value={query}
                    onChange={(event) => { setQuery(event.target.value); setPage(1); }}
                    placeholder="Tìm công việc..."
                    aria-label="Tìm công việc"
                    className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-blue-600"
                />
                <select value={projectFilter} onChange={(event) => setFilter(setProjectFilter)(event.target.value)} aria-label="Lọc theo dự án" className={SELECT}>
                    <option value="all">Tất cả dự án</option>
                    {projects.map((project) => (
                        <option key={project.id} value={project.id}>
                            {project.title}
                        </option>
                    ))}
                </select>
                <select value={statusFilter} onChange={(event) => setFilter(setStatusFilter)(event.target.value)} aria-label="Lọc theo trạng thái" className={SELECT}>
                    <option value="all">Tất cả trạng thái</option>
                    {TASK_STATUSES.map((status) => <option key={status}>{status}</option>)}
                </select>
                <select value={priorityFilter} onChange={(event) => setFilter(setPriorityFilter)(event.target.value)} aria-label="Lọc theo ưu tiên" className={SELECT}>
                    <option value="all">Tất cả ưu tiên</option>
                    {TASK_PRIORITIES.map((priority) => <option key={priority}>{priority}</option>)}
                </select>
                <select value={assignee} onChange={(event) => setFilter(setAssignee)(event.target.value)} aria-label="Lọc theo người phụ trách" className={SELECT}>
                    <option value="all">Tất cả người phụ trách</option>
                    {people.map((member) => (
                        <option key={member.id} value={member.id}>{member.fullName}</option>
                    ))}
                </select>
                <select value={due} onChange={(event) => setFilter(setDue)(event.target.value)} aria-label="Lọc theo hạn" className={SELECT}>
                    <option value="all">Tất cả thời hạn</option>
                    <option value="overdue">Quá hạn</option>
                    <option value="today">Hôm nay</option>
                    <option value="soon">7 ngày tới</option>
                </select>
                <select value={sort} onChange={(event) => setFilter(setSort)(event.target.value)} aria-label="Sắp xếp công việc" className={SELECT}>
                    <option value="due">Theo hạn</option>
                    <option value="priority">Theo ưu tiên</option>
                    <option value="status">Theo trạng thái</option>
                    <option value="created">Mới tạo</option>
                </select>
                <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={mine} onChange={(event) => setFilter(setMine)(event.target.checked)} />
                    Công việc của tôi
                </label>
            </div>

            {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}

            <div aria-busy={isLoading} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                {isLoading && !rows.length ? (
                    <div className="p-10 text-center">
                        <LoadingState label="Đang tải công việc..." />
                    </div>
                ) : error && !rows.length ? (
                    <div className="p-10 text-center space-y-3">
                        <p className="text-sm text-rose-700">Không thể tải danh sách công việc.</p>
                        <button
                            type="button"
                            onClick={() => setReloadKey((k) => k + 1)}
                            className="min-h-10 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                            Thử lại
                        </button>
                    </div>
                ) : rows.length === 0 ? (
                    <p className="p-10 text-center text-sm text-slate-500">Không tìm thấy công việc phù hợp.</p>
                ) : (
                    <>
                        {isLoading && (
                            <div className="border-b border-slate-100 bg-slate-50/80 px-4 py-2">
                                <LoadingState label="Đang cập nhật danh sách công việc..." className="text-xs" />
                            </div>
                        )}
                        <div className={`overflow-x-auto ${isLoading ? "opacity-60" : ""}`}>
                            <table className="w-full min-w-[1000px] table-fixed text-left text-sm">
                                <colgroup>
                                    <col />
                                    <col className="w-40" />
                                    <col className="w-32" />
                                    <col className="w-28" />
                                    <col className="w-28" />
                                    <col className="w-72" />
                                </colgroup>
                                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    <tr>
                                        <th scope="col" className="px-4 py-3">Công việc</th>
                                        <th scope="col" className="px-4 py-3">Người phụ trách</th>
                                        <th scope="col" className="px-4 py-3">Trạng thái</th>
                                        <th scope="col" className="px-4 py-3">Ưu tiên</th>
                                        <th scope="col" className="px-4 py-3">Hạn</th>
                                        <th scope="col" className="px-4 py-3 text-right">Thao tác</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {displayRows.map((task) => {
                                        const sync = pendingStatus.get(task.id);
                                        return (
                                            <tr key={task.id} className="align-middle">
                                                <td className="px-4 py-3">
                                                    <button type="button" onClick={() => setOpenTaskId(task.id)} className="block w-full min-w-0 text-left">
                                                        <p className="truncate text-sm font-semibold text-slate-900 hover:underline" title={task.title}>{task.title}</p>
                                                        {task.featureFlag && <FeatureFlagBadge flag={task.featureFlag} className="mt-1" />}
                                                        <p className="mt-1 truncate text-xs text-slate-500" title={task.description || undefined}>
                                                            {task.projectTitle} · {task.description || "Chưa có mô tả"}
                                                            {task.todos.length ? ` · Checklist ${task.todos.filter((todo) => todo.isDone).length}/${task.todos.length}` : ""}
                                                        </p>
                                                    </button>
                                                </td>
                                                <td className="truncate px-4 py-3 text-xs text-slate-600" title={task.assignee || undefined}>
                                                    {task.assignee || "Chưa giao"}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span className={`whitespace-nowrap rounded px-2 py-1 text-xs font-medium ${STATUS_STYLES[task.status]}`}>{task.status}</span>
                                                </td>
                                                <td className="px-4 py-3 text-xs text-slate-600">{task.priority}</td>
                                                <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">{formatDate(task.dueDate)}</td>
                                                <td className="px-4 py-3">
                                                    <div className="flex w-full gap-2">
                                                        <button
                                                            type="button"
                                                            aria-busy={(sync && sync.phase !== "failed") || undefined}
                                                            title={sync?.phase === "failed" ? `Chưa lưu được: ${sync.error}` : undefined}
                                                            onClick={() => (sync?.phase === "failed" ? taskStatusSync.retry(task.id) : toggleTaskStatus(task))}
                                                            className={`min-h-11 flex-[3] whitespace-nowrap rounded-lg border px-3 text-xs font-semibold ${
                                                                sync?.phase === "failed" ? "border-amber-400 bg-amber-50 text-amber-800" : ""
                                                            }`}>
                                                            {sync?.phase === "failed" ? (
                                                                "Chưa lưu · Thử lại"
                                                            ) : (
                                                                <span className="inline-flex items-center gap-1.5">
                                                                    {sync && <Spinner className="h-3 w-3 text-slate-400" />}
                                                                    {task.status === "Hoàn thành" ? "Mở lại" : "Hoàn thành"}
                                                                </span>
                                                            )}
                                                        </button>
                                                        <button type="button" onClick={() => setOpenTaskId(task.id)} className="min-h-11 flex-[2] whitespace-nowrap rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700">
                                                            Chi tiết
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}
            </div>
            <div className="flex items-center justify-end gap-3 text-sm">
                <button type="button" disabled={page <= 1 || isLoading} onClick={() => setPage(page - 1)} className="rounded border px-3 py-2 disabled:opacity-40">
                    Trước
                </button>
                <span>
                    Trang {page}/{meta.pageCount} · {meta.total} công việc
                </span>
                <button type="button" disabled={page >= meta.pageCount || isLoading} onClick={() => setPage(page + 1)} className="rounded border px-3 py-2 disabled:opacity-40">
                    Tiếp
                </button>
            </div>

            {openTaskId && <TaskDetailModal taskId={openTaskId} onClose={() => setOpenTaskId(null)} onChanged={reload} />}
        </section>
    );
}
