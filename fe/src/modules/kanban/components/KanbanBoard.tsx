import { useMemo, useState, type DragEvent } from 'react';
import { errorMessage, projectsApi } from '../../../shared/api';
import { LoadingState, Spinner } from '../../../shared/components/LoadingIndicator';
import { useSyncEvents, useSyncSnapshot } from '../../../shared/sync/syncQueue';
import { CreateTask } from '../../projects/components/CreateTask';
import { FeatureFlagBadge } from '../../projects/components/FeatureFlagSelect';
import {
  deadlineState,
  formatDate,
  initials,
  TASK_PRIORITIES,
  TASK_STATUSES,
  todayISO,
  type DeadlineState,
  type Project,
  type ProjectTask,
  type TaskInput,
  type TaskPriority,
  type TaskStatus,
} from '../../projects/projects';
import { useProjectDetail } from '../../projects/useProjectDetail';
import { TaskDetailModal } from '../../tasks/components/TaskDetailModal';
import { taskStatusSync, withPendingStatus } from '../../tasks/taskStatusSync';

interface KanbanBoardProps {
  projects: Project[];
  projectsLoaded: boolean;
  /** Dự án lấy từ URL (#kanban/<id>); null = tự chọn dự án đầu tiên. */
  projectId: string | null;
  currentUserId: string;
  onSelectProject: (projectId: string) => void;
  onOpenProject: (projectId: string) => void;
  onCreateProject: () => void;
  /** Báo cho màn hình cha tải lại dữ liệu + hiện thông báo. */
  onChanged: (message?: string) => void;
}

/** Màu cột theo trạng thái. */
const COLUMN_STYLES: Record<TaskStatus, { dot: string; top: string; count: string }> = {
  'Cần làm': { dot: 'bg-slate-400', top: 'border-t-slate-400', count: 'bg-slate-200 text-slate-700' },
  'Đang làm': { dot: 'bg-blue-500', top: 'border-t-blue-500', count: 'bg-blue-100 text-blue-800' },
  'Bị chặn': { dot: 'bg-amber-500', top: 'border-t-amber-500', count: 'bg-amber-100 text-amber-800' },
  'Hoàn thành': { dot: 'bg-emerald-500', top: 'border-t-emerald-500', count: 'bg-emerald-100 text-emerald-800' },
};

/** Màu card theo mức ưu tiên. */
const PRIORITY_CARD: Record<TaskPriority, { card: string; chip: string; swatch: string }> = {
  'Thấp': { card: 'border-l-slate-400 bg-white', chip: 'bg-slate-100 text-slate-700', swatch: 'bg-slate-400' },
  'Trung bình': { card: 'border-l-sky-500 bg-sky-50/60', chip: 'bg-sky-100 text-sky-800', swatch: 'bg-sky-500' },
  'Cao': { card: 'border-l-amber-500 bg-amber-50/70', chip: 'bg-amber-100 text-amber-800', swatch: 'bg-amber-500' },
  'Khẩn cấp': { card: 'border-l-rose-500 bg-rose-50/70', chip: 'bg-rose-100 text-rose-800', swatch: 'bg-rose-500' },
};

const PRIORITY_RANK: Record<TaskPriority, number> = { 'Khẩn cấp': 0, 'Cao': 1, 'Trung bình': 2, 'Thấp': 3 };
const SELECT = 'min-h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm';

/** Hạn gần nhất lên trước, cùng hạn thì ưu tiên cao lên trước. */
function compareTasks(a: ProjectTask, b: ProjectTask) {
  const dueA = a.dueDate || '9999-12-31';
  const dueB = b.dueDate || '9999-12-31';
  if (dueA !== dueB) return dueA < dueB ? -1 : 1;
  return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
}

function DeadlineBadge({ state }: { state: DeadlineState }) {
  if (!state) return null;
  if (state.kind === 'overdue') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-semibold text-white" title="Công việc đã quá hạn">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
        Trễ hạn {state.days} ngày
      </span>
    );
  }
  const label = state.days === 0 ? 'Hết hạn hôm nay' : state.days === 1 ? 'Hết hạn ngày mai' : `Còn ${state.days} ngày`;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-300" title="Công việc sắp đến hạn">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
      </svg>
      {label}
    </span>
  );
}

export function KanbanBoard({
  projects,
  projectsLoaded,
  projectId,
  currentUserId,
  onSelectProject,
  onOpenProject,
  onCreateProject,
  onChanged,
}: KanbanBoardProps) {
  const fallbackProject = projects.find(project => !project.archived) ?? projects[0];
  const activeProjectId = projectId ?? fallbackProject?.id ?? null;
  const { project, setProject, isCurrentProject, isLoading, loadError, clearError, load, retry } = useProjectDetail(activeProjectId);

  const [query, setQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [mineOnly, setMineOnly] = useState(false);
  const [dragTaskId, setDragTaskId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<TaskStatus | null>(null);
  const [error, setError] = useState('');
  const [showCreateTask, setShowCreateTask] = useState(false);
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);

  const today = todayISO();
  // Trạng thái người dùng vừa kéo thả (chưa được server xác nhận) được phủ lên dữ liệu server,
  // nên card chuyển cột ngay và không bị lần tải lại nào "kéo" về chỗ cũ.
  const pendingStatus = useSyncSnapshot(taskStatusSync);
  const serverTasks = useMemo(() => (isCurrentProject && project ? project.tasks : []), [isCurrentProject, project]);
  const tasks = useMemo(() => withPendingStatus(serverTasks, pendingStatus), [serverTasks, pendingStatus]);
  const failedCount = [...pendingStatus.values()].filter(item => item.phase === 'failed').length;
  const savingCount = pendingStatus.size - failedCount;
  const canEdit = Boolean(isCurrentProject && project?.permissions.canEdit && !project.archived);

  const visibleTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tasks.filter(task =>
      (priorityFilter === 'all' || task.priority === priorityFilter) &&
      (!mineOnly || task.assigneeIds.includes(currentUserId)) &&
      (!q || task.title.toLowerCase().includes(q) || task.description?.toLowerCase().includes(q)),
    );
  }, [tasks, query, priorityFilter, mineOnly, currentUserId]);

  const columns = useMemo(
    () => TASK_STATUSES.map(status => ({ status, tasks: visibleTasks.filter(task => task.status === status).sort(compareTasks) })),
    [visibleTasks],
  );

  const overdueCount = tasks.filter(task => deadlineState(task, today)?.kind === 'overdue').length;
  const dueSoonCount = tasks.filter(task => deadlineState(task, today)?.kind === 'soon').length;

  const changed = (message?: string) => {
    load();
    onChanged(message);
  };

  /** Vá trạng thái trong dữ liệu gốc (sau khi server xác nhận / hoàn tác). */
  const patchStatus = (taskId: string, status: TaskStatus) => {
    setProject(current => current && {
      ...current,
      tasks: current.tasks.map(item => (item.id === taskId && item.status !== status ? { ...item, status } : item)),
    });
  };

  useSyncEvents(taskStatusSync, event => {
    if (event.type === 'confirmed') patchStatus(event.key, event.value);
    else if (event.type === 'rejected') {
      patchStatus(event.key, event.restored);
      const title = serverTasks.find(item => item.id === event.key)?.title;
      if (title !== undefined) setError(`Không thể chuyển "${title}" sang ${event.value}: ${errorMessage(event.error)}`);
    } else {
      // Mọi thay đổi đã lưu xong: tải lại 1 lần duy nhất (tiến độ, thống kê...).
      load();
      onChanged();
    }
  });

  /** Không chờ API: ghi vào hàng đợi, UI đổi ngay. Kéo liên tục chỉ gửi trạng thái cuối cùng. */
  const moveTask = (task: ProjectTask, status: TaskStatus) => {
    if (!canEdit || task.status === status) return;
    const serverStatus = serverTasks.find(item => item.id === task.id)?.status ?? task.status;
    setError('');
    taskStatusSync.set(task.id, status, serverStatus);
  };

  const createTask = async (input: TaskInput) => {
    if (!project) return;
    await projectsApi.createTask(project.id, input);
    setShowCreateTask(false);
    changed('Đã tạo và phân công công việc.');
  };

  const onDragStart = (event: DragEvent<HTMLElement>, task: ProjectTask) => {
    event.dataTransfer.setData('text/plain', task.id);
    event.dataTransfer.effectAllowed = 'move';
    setDragTaskId(task.id);
  };

  const onDragEnd = () => {
    setDragTaskId(null);
    setDragOverStatus(null);
  };

  const onColumnDragOver = (event: DragEvent<HTMLElement>, status: TaskStatus) => {
    if (!dragTaskId) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    if (dragOverStatus !== status) setDragOverStatus(status);
  };

  const onColumnDragLeave = (event: DragEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragOverStatus(null);
  };

  const onColumnDrop = (event: DragEvent<HTMLElement>, status: TaskStatus) => {
    event.preventDefault();
    const id = event.dataTransfer.getData('text/plain') || dragTaskId;
    onDragEnd();
    const task = tasks.find(item => item.id === id);
    if (task) moveTask(task, status);
  };

  // ---- Trạng thái rỗng / đang tải ----
  if (!projectsLoaded) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center" aria-busy="true">
        <LoadingState label="Đang tải dự án..." />
      </div>
    );
  }

  if (!projects.length) {
    return (
      <section className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <h1 className="text-lg font-semibold text-slate-950">Chưa có bảng Kanban nào</h1>
        <p className="mt-1 text-sm text-slate-500">Mỗi dự án tương ứng với một bảng Kanban. Hãy tạo dự án đầu tiên.</p>
        <button type="button" onClick={onCreateProject} className="mt-4 min-h-11 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white hover:bg-slate-800">
          + Tạo dự án
        </button>
      </section>
    );
  }

  return (
    <section aria-labelledby="kanban-title" className="space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 id="kanban-title" className="text-2xl font-semibold tracking-tight text-slate-950">Bảng Kanban</h1>
          <p className="mt-1 text-sm text-slate-500">Kéo thả card giữa các cột để cập nhật trạng thái công việc.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="kanban-project" className="sr-only">Chọn dự án</label>
          <select
            id="kanban-project"
            value={activeProjectId ?? ''}
            onChange={event => { setShowCreateTask(false); setError(''); onSelectProject(event.target.value); }}
            className={`${SELECT} max-w-64 font-medium`}
          >
            {projects.map(item => (
              <option key={item.id} value={item.id}>
                {item.title}{item.archived ? ' (đã lưu trữ)' : ''}
              </option>
            ))}
          </select>
          {activeProjectId && (
            <button type="button" onClick={() => onOpenProject(activeProjectId)} className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              Chi tiết dự án
            </button>
          )}
          {isCurrentProject && project?.permissions.canEdit && (
            <button
              type="button"
              disabled={project.archived}
              onClick={() => setShowCreateTask(true)}
              className="min-h-10 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              + Tạo công việc
            </button>
          )}
        </div>
      </div>

      {isLoading && !isCurrentProject ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center" aria-busy="true">
          <LoadingState label="Đang tải bảng Kanban..." />
        </div>
      ) : loadError && !isCurrentProject ? (
        <div className="space-y-3 rounded-lg border border-rose-200 bg-rose-50 p-4">
          <p role="alert" className="text-sm text-rose-700">{loadError}</p>
          <button type="button" onClick={() => { retry(); }} className="min-h-10 rounded-lg border border-rose-300 bg-white px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50">
            Thử lại
          </button>
        </div>
      ) : project && isCurrentProject ? (
        <>
          {project.archived && (
            <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
              Dự án đã được lưu trữ — bảng chỉ cho phép xem.
            </p>
          )}
          {!project.archived && !project.permissions.canEdit && (
            <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
              Bạn chỉ có quyền xem trong dự án này nên không thể kéo thả công việc.
            </p>
          )}
          {failedCount > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <span role="alert">
                {failedCount} thay đổi chưa lưu được (lỗi kết nối). Bảng vẫn giữ thay đổi của bạn và sẽ tự gửi lại khi có mạng.
              </span>
              <span className="flex gap-2">
                <button type="button" onClick={() => taskStatusSync.retry()} className="min-h-9 rounded-lg bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-700">
                  Thử lại ngay
                </button>
                <button type="button" onClick={() => taskStatusSync.discard()} className="min-h-9 rounded-lg border border-amber-400 bg-white px-3 text-xs font-semibold hover:bg-amber-100">
                  Hoàn tác
                </button>
              </span>
            </div>
          ) : savingCount > 0 && (
            <p role="status" className="inline-flex items-center gap-2 text-xs text-slate-500">
              <Spinner className="h-3 w-3" /> Đang lưu {savingCount} thay đổi...
            </p>
          )}
          {(error || loadError) && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              <span role="alert">{error || loadError}</span>
              <button type="button" onClick={() => { setError(''); clearError(); load(); }} className="min-h-9 rounded-lg border border-rose-300 bg-white px-3 text-xs font-semibold">
                Đóng
              </button>
            </div>
          )}

          {showCreateTask && (
            <CreateTask
              projectId={project.id}
              members={project.memberList}
              onCancel={() => setShowCreateTask(false)}
              onCreate={createTask}
            />
          )}

          {/* Thống kê + bộ lọc */}
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">{tasks.length} công việc</span>
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800">Tiến độ {project.progress}%</span>
              {overdueCount > 0 && <span className="rounded-full bg-rose-600 px-2.5 py-1 font-semibold text-white">{overdueCount} trễ hạn</span>}
              {dueSoonCount > 0 && <span className="rounded-full bg-amber-100 px-2.5 py-1 font-semibold text-amber-800 ring-1 ring-amber-300">{dueSoonCount} sắp đến hạn</span>}
              <span className="ml-1 hidden items-center gap-3 text-slate-500 sm:inline-flex" aria-label="Chú thích màu theo mức ưu tiên">
                {TASK_PRIORITIES.map(priority => (
                  <span key={priority} className="inline-flex items-center gap-1">
                    <span className={`h-2.5 w-2.5 rounded-sm ${PRIORITY_CARD[priority].swatch}`} aria-hidden="true" />
                    {priority}
                  </span>
                ))}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="Tìm trên bảng..."
                aria-label="Tìm công việc trên bảng"
                className="min-h-10 w-48 rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-blue-600"
              />
              <select value={priorityFilter} onChange={event => setPriorityFilter(event.target.value as 'all' | TaskPriority)} aria-label="Lọc theo ưu tiên" className={SELECT}>
                <option value="all">Mọi ưu tiên</option>
                {TASK_PRIORITIES.map(priority => <option key={priority}>{priority}</option>)}
              </select>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={mineOnly} onChange={event => setMineOnly(event.target.checked)} />
                Việc của tôi
              </label>
            </div>
          </div>

          {/* Bảng */}
          <div className="grid auto-cols-[minmax(260px,1fr)] grid-flow-col gap-4 overflow-x-auto pb-2 lg:grid-flow-row lg:grid-cols-4">
            {columns.map(({ status, tasks: columnTasks }, columnIndex) => {
              const style = COLUMN_STYLES[status];
              const isOver = dragOverStatus === status;
              return (
                <section
                  key={status}
                  aria-label={`Cột ${status}`}
                  onDragOver={event => onColumnDragOver(event, status)}
                  onDragLeave={onColumnDragLeave}
                  onDrop={event => onColumnDrop(event, status)}
                  className={`flex min-h-[420px] flex-col rounded-xl border border-t-4 ${style.top} p-3 transition-colors ${
                    isOver ? 'border-blue-300 bg-blue-50 ring-2 ring-blue-300' : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <header className="mb-3 flex items-center justify-between px-1">
                    <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <span className={`h-2.5 w-2.5 rounded-full ${style.dot}`} aria-hidden="true" />
                      {status}
                    </h2>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${style.count}`}>{columnTasks.length}</span>
                  </header>

                  <div className="flex flex-1 flex-col gap-2.5">
                    {columnTasks.map(task => {
                      const deadline = deadlineState(task, today);
                      const priority = PRIORITY_CARD[task.priority];
                      const sync = pendingStatus.get(task.id);
                      const isDragging = dragTaskId === task.id;
                      const doneTodos = task.todos.filter(todo => todo.isDone).length;
                      const prev = TASK_STATUSES[columnIndex - 1];
                      const next = TASK_STATUSES[columnIndex + 1];
                      return (
                        <article
                          key={task.id}
                          draggable={canEdit}
                          onDragStart={event => onDragStart(event, task)}
                          onDragEnd={onDragEnd}
                          aria-busy={sync && sync.phase !== 'failed' ? true : undefined}
                          className={`group rounded-lg border border-slate-200 border-l-4 p-3 shadow-xs transition ${priority.card} ${
                            deadline?.kind === 'overdue' ? 'ring-1 ring-rose-300' : ''
                          } ${task.status === 'Hoàn thành' ? 'opacity-75' : ''} ${
                            canEdit ? 'cursor-grab active:cursor-grabbing hover:shadow-md' : ''
                          } ${isDragging ? 'opacity-40' : ''} ${sync?.phase === 'failed' ? 'ring-2 ring-amber-400' : ''}`}
                        >
                          {deadline && <div className="mb-2"><DeadlineBadge state={deadline} /></div>}
                          <button type="button" onClick={() => setOpenTaskId(task.id)} className="block w-full text-left">
                            <p className={`text-sm font-semibold text-slate-900 hover:underline ${task.status === 'Hoàn thành' ? 'line-through decoration-slate-400' : ''}`}>
                              {task.title}
                            </p>
                            {task.description && <p className="mt-1 line-clamp-2 text-xs text-slate-500">{task.description}</p>}
                          </button>
                          {task.featureFlag && <FeatureFlagBadge flag={task.featureFlag} className="mt-2" />}

                          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className={`rounded px-1.5 py-0.5 font-semibold ${priority.chip}`}>{task.priority}</span>
                            {task.dueDate && (
                              <span className={`tabular-nums ${deadline?.kind === 'overdue' ? 'font-semibold text-rose-700' : 'text-slate-500'}`}>
                                📅 {formatDate(task.dueDate)}
                              </span>
                            )}
                            {task.todos.length > 0 && (
                              <span className={doneTodos === task.todos.length ? 'text-emerald-700' : 'text-slate-500'}>
                                ☑ {doneTodos}/{task.todos.length}
                              </span>
                            )}
                          </div>

                          <div className="mt-3 flex items-center justify-between gap-2">
                            <div className="flex -space-x-1.5" aria-label={task.assignee || 'Chưa giao'} title={task.assignee || 'Chưa giao'}>
                              {task.assigneeList.length ? (
                                task.assigneeList.slice(0, 3).map(user => (
                                  <span key={user.id} className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-slate-200 text-[9px] font-bold text-slate-700">
                                    {initials(user.fullName)}
                                  </span>
                                ))
                              ) : (
                                <span className="text-[11px] text-slate-400">Chưa giao</span>
                              )}
                              {task.assigneeList.length > 3 && (
                                <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-slate-100 text-[9px] font-bold text-slate-600">
                                  +{task.assigneeList.length - 3}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5">
                              {sync?.phase === 'failed' ? (
                                <button type="button" onClick={() => taskStatusSync.retry(task.id)} title={sync.error} className="rounded border border-amber-400 bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100">
                                  Chưa lưu · Thử lại
                                </button>
                              ) : sync && (
                                // Chỉ báo nhẹ, không khóa card: vẫn kéo thả / bấm chuyển tiếp được.
                                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400" title={sync.phase === 'retrying' ? `Đang thử lại: ${sync.error}` : 'Đang lưu'}>
                                  <Spinner className="h-2.5 w-2.5" />
                                  {sync.phase === 'retrying' && 'Thử lại...'}
                                </span>
                              )}
                              {canEdit && (
                                // Nút chuyển cột cho bàn phím / màn hình cảm ứng (không kéo thả được).
                                <div className="flex gap-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                                  {prev && (
                                    <button type="button" onClick={() => moveTask(task, prev)} aria-label={`Chuyển "${task.title}" sang ${prev}`} title={`Chuyển sang ${prev}`} className="flex h-7 w-7 items-center justify-center rounded border border-slate-300 bg-white text-xs text-slate-600 hover:bg-slate-100">
                                      ←
                                    </button>
                                  )}
                                  {next && (
                                    <button type="button" onClick={() => moveTask(task, next)} aria-label={`Chuyển "${task.title}" sang ${next}`} title={`Chuyển sang ${next}`} className="flex h-7 w-7 items-center justify-center rounded border border-slate-300 bg-white text-xs text-slate-600 hover:bg-slate-100">
                                      →
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                    {columnTasks.length === 0 && (
                      <p className={`flex flex-1 items-center justify-center rounded-lg border-2 border-dashed px-3 py-8 text-center text-xs ${isOver ? 'border-blue-300 text-blue-700' : 'border-slate-200 text-slate-400'}`}>
                        {isOver ? 'Thả vào đây' : 'Chưa có công việc'}
                      </p>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </>
      ) : null}

      {openTaskId && <TaskDetailModal taskId={openTaskId} onClose={() => setOpenTaskId(null)} onChanged={changed} />}
    </section>
  );
}
