import { useState, type FormEvent } from 'react';
import { TEAM_MEMBERS, type TaskInput } from '../projects';

interface CreateTaskProps {
  members?: readonly string[];
  onCancel: () => void;
  onCreate: (input: TaskInput) => void;
}

const FIELD_CLASS = 'mt-1.5 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-950 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100';

export function CreateTask({ onCancel, onCreate, members = TEAM_MEMBERS }: CreateTaskProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskInput['status']>('Cần làm');
  const [priority, setPriority] = useState<TaskInput['priority']>('Trung bình');
  const [assignees, setAssignees] = useState<string[]>(members.length ? [members[0]] : []);
  const [dueDate, setDueDate] = useState('');
  const [todos, setTodos] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      onCreate({ title, description, status, priority, assignee: assignees[0] ?? '', assignees, dueDate, todos: todos.split('\n').map(todo => todo.trim()).filter(Boolean) });
    } catch {
      setError('Vui lòng nhập đầy đủ và đúng thông tin công việc.');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mb-4 rounded-xl border border-slate-200 bg-white p-5" aria-label="Tạo công việc mới">
      <div className="mb-4">
        <h3 className="text-base font-semibold text-slate-950">Tạo công việc mới</h3>
        <p className="mt-1 text-sm text-slate-500">Giao công việc cho một thành viên trong nhóm.</p>
      </div>

      {error && <p role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">{error}</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <label htmlFor="task-title" className="text-sm font-medium text-slate-800">Tên công việc</label>
          <input id="task-title" value={title} onChange={event => setTitle(event.target.value)} className={FIELD_CLASS} placeholder="Ví dụ: Kiểm thử trang thanh toán" autoComplete="off" required />
        </div>
        <div>
          <label htmlFor="task-description" className="text-sm font-medium text-slate-800">Mô tả</label>
          <input id="task-description" value={description} onChange={event => setDescription(event.target.value)} className={FIELD_CLASS} placeholder="Mô tả ngắn về công việc" required />
        </div>
        <div>
          <label htmlFor="task-status" className="text-sm font-medium text-slate-800">Trạng thái</label>
          <select id="task-status" value={status} onChange={event => setStatus(event.target.value as TaskInput['status'])} className={FIELD_CLASS}>
            <option>Cần làm</option><option>Đang làm</option><option>Hoàn thành</option>
          </select>
        </div>
        <div>
          <label htmlFor="task-priority" className="text-sm font-medium text-slate-800">Ưu tiên</label>
          <select id="task-priority" value={priority} onChange={event => setPriority(event.target.value as TaskInput['priority'])} className={FIELD_CLASS}>
            <option>Thấp</option><option>Trung bình</option><option>Cao</option>
          </select>
        </div>
        <div>
          <label htmlFor="task-due-date" className="text-sm font-medium text-slate-800">Hạn hoàn thành</label>
          <input id="task-due-date" type="date" value={dueDate} onChange={event => setDueDate(event.target.value)} className={FIELD_CLASS} required />
        </div>
        <fieldset>
          <legend className="text-sm font-medium text-slate-800">Người được phân công</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {members.map(member => <label key={member} className="flex min-h-11 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm text-slate-700"><input type="checkbox" checked={assignees.includes(member)} onChange={event => setAssignees(current => event.target.checked ? [...current, member] : current.filter(item => item !== member))} className="h-4 w-4 accent-blue-600" />{member}</label>)}
          </div>
        </fieldset>
        <div>
          <label htmlFor="task-todos" className="text-sm font-medium text-slate-800">Công việc con</label>
          <textarea id="task-todos" value={todos} onChange={event => setTodos(event.target.value)} className={`${FIELD_CLASS} min-h-24`} placeholder={'Mỗi dòng là một công việc con'} />
        </div>
      </div>

      <div className="mt-5 flex flex-col-reverse gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} className="min-h-11 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950">Hủy</button>
        <button type="submit" className="min-h-11 rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950">Tạo và giao việc</button>
      </div>
    </form>
  );
}
