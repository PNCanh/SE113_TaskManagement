import { useEffect, useState, type FormEvent } from 'react';
import { errorMessage, projectsApi, tasksApi } from '../../../shared/api';
import { formatDate, STATUS_STYLES, TASK_PRIORITIES, TASK_STATUSES, type ProjectMember, type ProjectTask, type TaskPriority, type TaskStatus } from '../../projects/projects';

interface TaskDetailModalProps {
  taskId: string;
  onClose: () => void;
  /** Gọi sau mỗi thay đổi để màn hình cha tải lại dữ liệu. */
  onChanged: (message?: string) => void;
}

const FIELD = 'mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100';

export function TaskDetailModal({ taskId, onClose, onChanged }: TaskDetailModalProps) {
  const [task, setTask] = useState<ProjectTask | null>(null);
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [newTodo, setNewTodo] = useState('');
  const [form, setForm] = useState({ title: '', description: '', status: 'Cần làm' as TaskStatus, priority: 'Trung bình' as TaskPriority, dueDate: '', assigneeIds: [] as string[] });

  useEffect(() => {
    let cancelled = false;
    tasksApi.get(taskId)
      .then(async loaded => {
        if (cancelled) return;
        setTask(loaded);
        const list = await projectsApi.members(loaded.projectId).catch(() => []);
        if (!cancelled) setMembers(list);
      })
      .catch(err => !cancelled && setError(errorMessage(err)));
    return () => { cancelled = true; };
  }, [taskId]);

  const canEdit = task?.permissions?.canEdit ?? false;

  const run = async (action: () => Promise<unknown>, message?: string) => {
    setBusy(true);
    setError('');
    try {
      await action();
      setTask(await tasksApi.get(taskId));
      onChanged(message);
      return true;
    } catch (err) {
      setError(errorMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const startEdit = () => {
    if (!task) return;
    setForm({ title: task.title, description: task.description, status: task.status, priority: task.priority, dueDate: task.dueDate, assigneeIds: task.assigneeIds });
    setEditing(true);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.title.trim()) return setError('Vui lòng nhập tên công việc.');
    const ok = await run(() => tasksApi.update(taskId, { ...form, dueDate: form.dueDate || null }), 'Đã cập nhật công việc.');
    if (ok) setEditing(false);
  };

  const remove = async () => {
    if (!window.confirm('Bạn có chắc muốn xóa công việc này?')) return;
    setBusy(true);
    try {
      await tasksApi.remove(taskId);
      onChanged('Đã xóa công việc.');
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  const addTodo = async (event: FormEvent) => {
    event.preventDefault();
    if (!newTodo.trim()) return;
    if (await run(() => tasksApi.addTodo(taskId, newTodo.trim()))) setNewTodo('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true" aria-label="Chi tiết công việc" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-5 sm:p-6" onClick={event => event.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">{task?.projectTitle ?? 'Công việc'}</p>
            <h2 className="mt-1 text-lg font-semibold text-slate-950">{task?.title ?? 'Đang tải...'}</h2>
          </div>
          <button type="button" onClick={onClose} className="min-h-11 px-2 text-sm font-semibold text-slate-500 hover:text-slate-900">Đóng</button>
        </div>

        {error && <p role="alert" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

        {task && !editing && (
          <>
            <div className="mt-4 grid gap-3 rounded-lg bg-slate-50 p-4 text-sm sm:grid-cols-2">
              <p><span className="text-slate-500">Trạng thái: </span><span className={`rounded px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[task.status]}`}>{task.status}</span></p>
              <p><span className="text-slate-500">Ưu tiên: </span>{task.priority}</p>
              <p><span className="text-slate-500">Hạn: </span>{formatDate(task.dueDate)}</p>
              <p><span className="text-slate-500">Người tạo: </span>{task.createdBy ?? '—'}</p>
              <p className="sm:col-span-2"><span className="text-slate-500">Phụ trách: </span>{task.assignee || 'Chưa giao'}</p>
              {task.completedAt && <p className="sm:col-span-2"><span className="text-slate-500">Hoàn thành lúc: </span>{new Date(task.completedAt).toLocaleString('vi-VN')}</p>}
            </div>
            <p className="mt-4 whitespace-pre-wrap text-sm text-slate-700">{task.description || 'Chưa có mô tả.'}</p>

            {canEdit && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <label className="text-sm text-slate-600">Chuyển trạng thái:</label>
                <select value={task.status} disabled={busy} onChange={event => run(() => tasksApi.update(taskId, { status: event.target.value as TaskStatus }), 'Đã cập nhật trạng thái.')} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm">
                  {TASK_STATUSES.map(status => <option key={status}>{status}</option>)}
                </select>
              </div>
            )}

            <section className="mt-5">
              <h3 className="text-sm font-semibold text-slate-900">Checklist ({task.todos.filter(todo => todo.isDone).length}/{task.todos.length})</h3>
              <ul className="mt-2 space-y-1">
                {task.todos.map(todo => (
                  <li key={todo.id} className="flex items-center justify-between gap-2 rounded-md px-2 py-1 hover:bg-slate-50">
                    <label className="flex items-center gap-2 text-sm text-slate-700">
                      <input type="checkbox" checked={todo.isDone} disabled={!canEdit || busy} onChange={() => run(() => tasksApi.updateTodo(taskId, todo.id, { isDone: !todo.isDone }))} className="h-4 w-4 accent-blue-600" />
                      <span className={todo.isDone ? 'text-slate-400 line-through' : ''}>{todo.content}</span>
                    </label>
                    {canEdit && <button type="button" disabled={busy} onClick={() => run(() => tasksApi.removeTodo(taskId, todo.id))} className="text-xs text-rose-600 hover:underline">Xóa</button>}
                  </li>
                ))}
                {!task.todos.length && <li className="text-sm text-slate-500">Chưa có mục nào.</li>}
              </ul>
              {canEdit && (
                <form onSubmit={addTodo} className="mt-2 flex gap-2">
                  <input value={newTodo} onChange={event => setNewTodo(event.target.value)} placeholder="Thêm công việc con..." className="min-h-11 flex-1 rounded-lg border border-slate-300 px-3 text-sm" />
                  <button type="submit" disabled={busy} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm font-semibold">Thêm</button>
                </form>
              )}
            </section>

            <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4">
              {task.permissions?.canDelete && <button type="button" disabled={busy} onClick={remove} className="min-h-11 rounded-lg border border-rose-200 px-4 text-sm font-semibold text-rose-700">Xóa công việc</button>}
              {canEdit && <button type="button" onClick={startEdit} className="min-h-11 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white">Sửa công việc</button>}
            </div>
          </>
        )}

        {task && editing && (
          <form onSubmit={save} className="mt-4 space-y-3">
            <label className="block text-sm">Tên công việc<input value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} className={FIELD} required /></label>
            <label className="block text-sm">Mô tả<textarea value={form.description} onChange={event => setForm({ ...form, description: event.target.value })} className={`${FIELD} min-h-24 p-3`} /></label>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-sm">Trạng thái<select value={form.status} onChange={event => setForm({ ...form, status: event.target.value as TaskStatus })} className={FIELD}>{TASK_STATUSES.map(status => <option key={status}>{status}</option>)}</select></label>
              <label className="block text-sm">Ưu tiên<select value={form.priority} onChange={event => setForm({ ...form, priority: event.target.value as TaskPriority })} className={FIELD}>{TASK_PRIORITIES.map(priority => <option key={priority}>{priority}</option>)}</select></label>
              <label className="block text-sm">Hạn hoàn thành<input type="date" value={form.dueDate} onChange={event => setForm({ ...form, dueDate: event.target.value })} className={FIELD} /></label>
            </div>
            <fieldset>
              <legend className="text-sm">Người được phân công</legend>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                {members.map(member => (
                  <label key={member.id} className="inline-flex min-h-9 items-center gap-1.5 text-sm">
                    <input type="checkbox" checked={form.assigneeIds.includes(member.id)} onChange={event => setForm({ ...form, assigneeIds: event.target.checked ? [...form.assigneeIds, member.id] : form.assigneeIds.filter(id => id !== member.id) })} className="accent-blue-600" />
                    {member.fullName}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(false)} className="min-h-11 rounded-lg border px-4 text-sm">Hủy</button>
              <button type="submit" disabled={busy} className="min-h-11 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white disabled:opacity-60">{busy ? 'Đang lưu...' : 'Lưu'}</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
