import { useState, type FormEvent } from 'react';
import { Spinner } from '../../../shared/components/LoadingIndicator';
import { TASK_PRIORITIES, TASK_STATUSES, type TaskInput, type TaskPriority, type TaskStatus, type UserSummary } from '../projects';
import { FeatureFlagSelect } from './FeatureFlagSelect';

interface CreateTaskProps {
  projectId: string;
  members: UserSummary[];
  /** Tăng khi danh sách feature flag thay đổi để tải lại ô chọn flag. */
  flagsVersion?: number;
  onCancel: () => void;
  onCreate: (input: TaskInput) => Promise<void>;
}

const FIELD_CLASS = 'mt-1.5 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-950 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100';

export function CreateTask({ projectId, onCancel, onCreate, members, flagsVersion = 0 }: CreateTaskProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>('Cần làm');
  const [priority, setPriority] = useState<TaskPriority>('Trung bình');
  const [assigneeIds, setAssigneeIds] = useState<string[]>([]);
  const [dueDate, setDueDate] = useState('');
  const [todos, setTodos] = useState('');
  const [featureFlagId, setFeatureFlagId] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    if (!title.trim()) return setError('Vui lòng nhập tên công việc.');
    setSaving(true);
    setError('');
    try {
      await onCreate({
        title,
        description,
        status,
        priority,
        assigneeIds,
        dueDate: dueDate || null,
        todos: todos.split('\n').map(todo => todo.trim()).filter(Boolean),
        featureFlagId: featureFlagId || null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo công việc.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} aria-busy={saving} className="mb-4 rounded-xl border border-slate-200 bg-white p-5" aria-label="Tạo công việc mới">
      <div className="mb-4">
        <h3 className="text-base font-semibold text-slate-950">Tạo công việc mới</h3>
        <p className="mt-1 text-sm text-slate-500">Giao công việc cho thành viên trong dự án.</p>
      </div>

      {error && <p role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">{error}</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <label htmlFor="task-title" className="text-sm font-medium text-slate-800">Tên công việc</label>
          <input id="task-title" value={title} onChange={event => setTitle(event.target.value)} className={FIELD_CLASS} placeholder="Ví dụ: Kiểm thử trang thanh toán" autoComplete="off" required />
        </div>
        <div>
          <label htmlFor="task-description" className="text-sm font-medium text-slate-800">Mô tả</label>
          <input id="task-description" value={description} onChange={event => setDescription(event.target.value)} className={FIELD_CLASS} placeholder="Mô tả ngắn về công việc" />
        </div>
        <div>
          <label htmlFor="task-status" className="text-sm font-medium text-slate-800">Trạng thái</label>
          <select id="task-status" value={status} onChange={event => setStatus(event.target.value as TaskStatus)} className={FIELD_CLASS}>
            {TASK_STATUSES.map(item => <option key={item}>{item}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="task-priority" className="text-sm font-medium text-slate-800">Ưu tiên</label>
          <select id="task-priority" value={priority} onChange={event => setPriority(event.target.value as TaskPriority)} className={FIELD_CLASS}>
            {TASK_PRIORITIES.map(item => <option key={item}>{item}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="task-due-date" className="text-sm font-medium text-slate-800">Hạn hoàn thành</label>
          <input id="task-due-date" type="date" value={dueDate} onChange={event => setDueDate(event.target.value)} className={FIELD_CLASS} />
        </div>
        <div>
          <label htmlFor="task-feature-flag" className="text-sm font-medium text-slate-800">Feature flag</label>
          <FeatureFlagSelect
            id="task-feature-flag"
            projectId={projectId}
            value={featureFlagId}
            onChange={setFeatureFlagId}
            reloadKey={flagsVersion}
            className={FIELD_CLASS}
          />
        </div>
        <fieldset>
          <legend className="text-sm font-medium text-slate-800">Người được phân công</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {members.map(member => (
              <label key={member.id} className="flex min-h-11 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm text-slate-700">
                <input type="checkbox" checked={assigneeIds.includes(member.id)} onChange={event => setAssigneeIds(current => event.target.checked ? [...current, member.id] : current.filter(id => id !== member.id))} className="h-4 w-4 accent-blue-600" />
                <span className="truncate" title={member.email}>{member.fullName}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor="task-todos" className="text-sm font-medium text-slate-800">Công việc con</label>
          <textarea id="task-todos" value={todos} onChange={event => setTodos(event.target.value)} className={`${FIELD_CLASS} min-h-24`} placeholder={'Mỗi dòng là một công việc con'} />
        </div>
      </div>

      <div className="mt-5 flex flex-col-reverse gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
        <button type="button" disabled={saving} onClick={onCancel} className="min-h-11 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950">Hủy</button>
        <button type="submit" disabled={saving} aria-busy={saving || undefined} className="min-h-11 rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950">
          {saving ? (
            <span role="status" className="inline-flex items-center justify-center gap-2">
              <Spinner className="h-4 w-4" />
              <span>Đang tạo...</span>
            </span>
          ) : (
            'Tạo và giao việc'
          )}
        </button>
      </div>
    </form>
  );
}
