import { useCallback, useEffect, useState } from 'react';
import { errorMessage, projectsApi } from '../../../shared/api';
import { TaskDetailModal } from '../../tasks/components/TaskDetailModal';
import { formatDate, STATUS_STYLES, type ProjectDetailData, type TaskInput } from '../projects';
import { CreateTask } from './CreateTask';
import { FeatureFlags } from './FeatureFlags';
import { ProjectMembers } from './ProjectMembers';

interface ProjectDetailProps {
  projectId: string;
  currentUserId: string;
  onBack: () => void;
  /** Báo cho màn hình cha tải lại danh sách dự án + hiện thông báo. */
  onChanged: (message?: string) => void;
  onDeleted: () => void;
}

export function ProjectDetail({ projectId, currentUserId, onBack, onChanged, onDeleted }: ProjectDetailProps) {
  const [project, setProject] = useState<ProjectDetailData | null>(null);
  const [loadError, setLoadError] = useState('');
  const [showCreateTask, setShowCreateTask] = useState(false);
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(() => {
    projectsApi.get(projectId)
      .then(data => { setProject(data); setLoadError(''); })
      .catch(err => setLoadError(errorMessage(err)));
  }, [projectId]);

  useEffect(load, [load]);

  const changed = (message?: string) => {
    load();
    onChanged(message);
  };

  if (loadError) {
    return (
      <div>
        <button type="button" onClick={onBack} className="mb-4 min-h-11 text-sm font-medium text-slate-600 hover:text-slate-950">← Tất cả dự án</button>
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{loadError}</p>
      </div>
    );
  }
  if (!project) return <p className="text-sm text-slate-500">Đang tải dự án...</p>;

  const { permissions } = project;
  const tasks = project.tasks;

  const startEdit = () => {
    setTitle(project.title);
    setDescription(project.description);
    setStartDate(project.startDate ?? '');
    setEndDate(project.endDate ?? '');
    setError('');
    setIsEditing(true);
  };

  const saveProject = async () => {
    if (!title.trim()) return setError('Vui lòng nhập tên dự án.');
    if (startDate && endDate && endDate < startDate) return setError('Ngày kết thúc phải sau ngày bắt đầu.');
    try {
      await projectsApi.update(project.id, { title, description, startDate: startDate || null, endDate: endDate || null });
      setIsEditing(false);
      changed('Đã cập nhật dự án.');
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const toggleArchive = async () => {
    if (!window.confirm(project.archived ? 'Khôi phục dự án này?' : 'Lưu trữ dự án này?')) return;
    try {
      await projectsApi.update(project.id, { archived: !project.archived });
      changed(project.archived ? 'Đã khôi phục dự án.' : 'Đã lưu trữ dự án.');
    } catch (err) {
      onChanged(errorMessage(err));
    }
  };

  const deleteProject = async () => {
    if (!window.confirm('Bạn có chắc muốn xóa dự án này? Toàn bộ công việc sẽ bị xóa.')) return;
    try {
      await projectsApi.remove(project.id);
      onDeleted();
    } catch (err) {
      onChanged(errorMessage(err));
    }
  };

  const createTask = async (input: TaskInput) => {
    await projectsApi.createTask(project.id, input);
    setShowCreateTask(false);
    changed('Đã tạo và phân công công việc.');
  };

  return (
    <>
      <div>
        <button
          type="button"
          onClick={onBack}
          className="mb-4 min-h-11 rounded-md pr-2 text-sm font-medium text-slate-600 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950"
        >
          ← Tất cả dự án
        </button>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          {isEditing ? (
            <form className="w-full max-w-xl space-y-3 rounded-xl border border-slate-200 bg-white p-4" onSubmit={event => { event.preventDefault(); saveProject(); }}>
              {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
              <div><label htmlFor="edit-project-title" className="text-xs font-semibold text-slate-700">Tên dự án</label><input id="edit-project-title" value={title} onChange={event => setTitle(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" required /></div>
              <div><label htmlFor="edit-project-description" className="text-xs font-semibold text-slate-700">Mô tả</label><textarea id="edit-project-description" value={description} onChange={event => setDescription(event.target.value)} className="mt-1 min-h-24 w-full rounded-lg border border-slate-300 p-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" /></div>
              <div className="flex flex-wrap gap-4">
                <label className="block text-sm">Ngày bắt đầu <input type="date" value={startDate} onChange={event => setStartDate(event.target.value)} className="rounded border p-2" /></label>
                <label className="block text-sm">Ngày kết thúc <input type="date" min={startDate} value={endDate} onChange={event => setEndDate(event.target.value)} className="rounded border p-2" /></label>
              </div>
              <div className="flex justify-end gap-2"><button type="button" onClick={() => setIsEditing(false)} className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700">Hủy</button><button type="submit" className="min-h-11 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white">Lưu thay đổi</button></div>
            </form>
          ) : <div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">{project.title}</h1>
            <p className="mt-1 text-sm text-slate-500">{project.description || 'Chưa có mô tả.'}</p>
            <p className="mt-2 text-sm text-slate-600">Chủ sở hữu: {project.owner ?? '—'} · Vai trò của bạn: {project.memberList.find(member => member.id === currentUserId)?.roleLabel ?? 'Quản trị hệ thống'}</p>
            <p className="mt-1 text-sm text-slate-600">{project.startDate ? formatDate(project.startDate) : 'Chưa có ngày bắt đầu'} — {project.endDate ? formatDate(project.endDate) : 'Chưa có ngày kết thúc'} · {project.archived ? 'Đã lưu trữ' : 'Đang hoạt động'}</p>
          </div>}
          {!isEditing && (
            <div className="flex flex-wrap items-center gap-2">
              {permissions.canManage && <button type="button" onClick={startEdit} className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold">Sửa dự án</button>}
              {permissions.canManage && <button type="button" onClick={toggleArchive} className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold">{project.archived ? 'Khôi phục' : 'Lưu trữ'}</button>}
              {permissions.canDelete && <button type="button" onClick={deleteProject} className="min-h-11 rounded-lg border border-rose-200 px-4 text-sm font-semibold text-rose-700">Xóa dự án</button>}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 divide-x divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="p-4 sm:p-5">
          <p className="text-xs text-slate-500">Tổng công việc</p>
          <p className="mt-2 text-2xl font-medium tabular-nums text-slate-950">{project.totalTasks}</p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs text-slate-500">Hoàn thành</p>
          <p className="mt-2 text-2xl font-medium tabular-nums text-slate-950">{project.completedTasks}</p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs text-slate-500">Tiến độ</p>
          <p className="mt-2 text-2xl font-medium tabular-nums text-slate-950">{project.progress}%</p>
        </div>
      </div>

      <section aria-labelledby="project-task-title">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="project-task-title" className="text-base font-semibold text-slate-950">Tất cả công việc</h2>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-slate-500 sm:inline">{tasks.length} công việc</span>
            {permissions.canEdit && <button type="button" disabled={project.archived} onClick={() => setShowCreateTask(true)} className="min-h-11 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950">+ Tạo công việc</button>}
          </div>
        </div>
        {showCreateTask && (
          <CreateTask
            members={project.memberList}
            onCancel={() => setShowCreateTask(false)}
            onCreate={createTask}
          />
        )}
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="hidden grid-cols-[minmax(0,1fr)_120px_110px_150px_90px] gap-4 border-b border-slate-200 px-4 py-3 text-xs text-slate-500 md:grid">
            <span>Công việc</span><span>Trạng thái</span><span>Ưu tiên</span><span>Phụ trách</span><span>Hạn</span>
          </div>
          {tasks.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-sm font-medium text-slate-800">Dự án chưa có công việc</p>
              <p className="mt-1 text-sm text-slate-500">Công việc mới sẽ xuất hiện tại đây.</p>
            </div>
          ) : (
          <div className="divide-y divide-slate-100">
            {tasks.map(task => (
              <button type="button" key={task.id} onClick={() => setOpenTaskId(task.id)} className="grid w-full gap-2 px-4 py-4 text-left hover:bg-slate-50 md:grid-cols-[minmax(0,1fr)_120px_110px_150px_90px] md:items-center md:gap-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">{task.title}</p>
                  <p className="mt-0.5 truncate text-xs text-slate-500">{task.todos.length ? `Checklist ${task.todos.filter(todo => todo.isDone).length}/${task.todos.length}` : task.description || 'Chưa có mô tả'}</p>
                </div>
                <div><span className={`inline-flex rounded px-2 py-1 text-xs font-medium ${STATUS_STYLES[task.status]}`}>{task.status}</span></div>
                <p className={task.priority === 'Cao' || task.priority === 'Khẩn cấp' ? 'text-xs font-medium text-amber-700' : 'text-xs text-slate-600'}>{task.priority}</p>
                <p className="truncate text-xs text-slate-600">{task.assignee || 'Chưa giao'}</p>
                <p className="text-xs tabular-nums text-slate-500">{formatDate(task.dueDate)}</p>
              </button>
            ))}
          </div>
          )}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <ProjectMembers projectId={project.id} members={project.memberList} currentUserId={currentUserId} canManage={permissions.canManage} onChanged={message => {
          if (message === 'Bạn đã rời dự án.') { onChanged(message); onBack(); } else changed(message);
        }} />
        <FeatureFlags projectId={project.id} canManage={permissions.canManage} canEdit={permissions.canEdit} />
      </div>

      {openTaskId && <TaskDetailModal taskId={openTaskId} onClose={() => setOpenTaskId(null)} onChanged={changed} />}
    </>
  );
}
