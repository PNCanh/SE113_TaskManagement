import { useState } from 'react';
import { CreateTask } from './CreateTask';
import { TEAM_MEMBERS, type Project, type ProjectInput, type ProjectTask, type TaskInput } from '../projects';

interface ProjectDetailProps {
  project: Project;
  tasks: ProjectTask[];
  onBack: () => void;
  onCreateTask: (input: TaskInput) => void;
  onUpdateProject: (input: ProjectInput) => void;
  onDeleteProject: () => void;
  onArchive: () => void;
}

const STATUS_STYLES: Record<ProjectTask['status'], string> = {
  'Cần làm': 'bg-slate-100 text-slate-700',
  'Đang làm': 'bg-blue-50 text-blue-800',
  'Hoàn thành': 'bg-emerald-50 text-emerald-800',
};

export function ProjectDetail({ project, tasks, onBack, onCreateTask, onUpdateProject, onDeleteProject, onArchive }: ProjectDetailProps) {
  const [showCreateTask, setShowCreateTask] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState(project.title);
  const [description, setDescription] = useState(project.description);
  const [owner, setOwner] = useState(project.owner ?? TEAM_MEMBERS[0]);
  const [members, setMembers] = useState<string[]>(project.members ?? [...TEAM_MEMBERS]);
  const [startDate, setStartDate] = useState(project.startDate ?? '');
  const [endDate, setEndDate] = useState(project.endDate ?? '');
  const [error, setError] = useState('');
  const completed = tasks.filter(task => task.status === 'Hoàn thành').length;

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
            <form className="w-full max-w-xl space-y-3 rounded-xl border border-slate-200 bg-white p-4" onSubmit={event => {
              event.preventDefault();
              try { onUpdateProject({ title, description, owner, members, startDate, endDate }); setIsEditing(false); setError(''); } catch { setError('Kiểm tra thành viên và khoảng thời gian dự án.'); }
            }}>
              {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
              <div><label htmlFor="edit-project-title" className="text-xs font-semibold text-slate-700">Tên dự án</label><input id="edit-project-title" value={title} onChange={event => setTitle(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" required /></div>
              <div><label htmlFor="edit-project-description" className="text-xs font-semibold text-slate-700">Mô tả</label><textarea id="edit-project-description" value={description} onChange={event => setDescription(event.target.value)} className="mt-1 min-h-24 w-full rounded-lg border border-slate-300 p-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" required /></div>
              <label className="block text-sm">Chủ sở hữu<select value={owner} onChange={event => setOwner(event.target.value as typeof owner)} className="ml-2 rounded border p-2">{TEAM_MEMBERS.map(member => <option key={member}>{member}</option>)}</select></label>
              <fieldset><legend className="text-sm">Thành viên</legend>{TEAM_MEMBERS.map(member => <label key={member} className="mr-3 inline-flex gap-1 text-sm"><input type="checkbox" checked={members.includes(member)} onChange={event => setMembers(current => event.target.checked ? [...current, member] : current.filter(item => item !== member))} />{member}</label>)}</fieldset>
              <label className="block text-sm">Ngày bắt đầu <input type="date" value={startDate} onChange={event => setStartDate(event.target.value)} className="rounded border p-2" /></label><label className="block text-sm">Ngày kết thúc <input type="date" min={startDate} value={endDate} onChange={event => setEndDate(event.target.value)} className="rounded border p-2" /></label>
              <div className="flex justify-end gap-2"><button type="button" onClick={() => setIsEditing(false)} className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700">Hủy</button><button type="submit" className="min-h-11 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white">Lưu thay đổi</button></div>
            </form>
          ) : <div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">{project.title}</h1>
            <p className="mt-1 text-sm text-slate-500">{project.description}</p>
            <p className="mt-2 text-sm text-slate-600">Chủ sở hữu: {project.owner ?? 'Linh Nguyễn'} · Thành viên: {(project.members ?? TEAM_MEMBERS).join(', ')}</p><p className="mt-1 text-sm text-slate-600">{project.startDate || 'Chưa có ngày bắt đầu'} — {project.endDate || 'Chưa có ngày kết thúc'} · {project.archived ? 'Đã lưu trữ' : 'Đang hoạt động'}</p>
          </div>}
          {!isEditing && <div className="flex flex-wrap items-center gap-2"><button type="button" onClick={() => setIsEditing(true)} className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold">Sửa dự án</button><button type="button" onClick={onArchive} className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold">{project.archived ? 'Khôi phục' : 'Lưu trữ'}</button><button type="button" onClick={onDeleteProject} className="min-h-11 rounded-lg border border-rose-200 px-4 text-sm font-semibold text-rose-700">Xóa dự án</button></div>}
        </div>
      </div>

      <div className="grid grid-cols-3 divide-x divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="p-4 sm:p-5">
          <p className="text-xs text-slate-500">Tổng công việc</p>
          <p className="mt-2 text-2xl font-medium tabular-nums text-slate-950">{tasks.length}</p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs text-slate-500">Hoàn thành</p>
          <p className="mt-2 text-2xl font-medium tabular-nums text-slate-950">{completed}</p>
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
            <button type="button" disabled={project.archived} onClick={() => setShowCreateTask(true)} className="min-h-11 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950">+ Tạo công việc</button>
          </div>
        </div>
        {showCreateTask && (
          <CreateTask
            members={project.members ?? TEAM_MEMBERS}
            onCancel={() => setShowCreateTask(false)}
            onCreate={input => {
              onCreateTask(input);
              setShowCreateTask(false);
            }}
          />
        )}
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="hidden grid-cols-[minmax(0,1fr)_120px_110px_150px_72px] gap-4 border-b border-slate-200 px-4 py-3 text-xs text-slate-500 md:grid">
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
              <article key={task.id} className="grid gap-2 px-4 py-4 md:grid-cols-[minmax(0,1fr)_120px_110px_150px_72px] md:items-center md:gap-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">{task.title}</p>
                  <p className="mt-0.5 font-mono text-xs text-slate-500">{task.id}</p>
                </div>
                <div><span className={`inline-flex rounded px-2 py-1 text-xs font-medium ${STATUS_STYLES[task.status]}`}>{task.status}</span></div>
                <p className={task.priority === 'Cao' ? 'text-xs font-medium text-amber-700' : 'text-xs text-slate-600'}>{task.priority}</p>
                <p className="text-xs text-slate-600">{task.assignee}</p>
                <p className="text-xs tabular-nums text-slate-500">{task.dueDate}</p>
              </article>
            ))}
          </div>
          )}
        </div>
      </section>
    </>
  );
}
