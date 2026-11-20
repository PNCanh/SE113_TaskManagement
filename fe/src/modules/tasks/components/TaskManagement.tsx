import { useMemo, useState } from 'react';
import { CreateTask } from '../../projects/components/CreateTask';
import { TEAM_MEMBERS, type Project, type ProjectTask, type TaskInput } from '../../projects/projects';
import { paginateTasks, queryTasks } from '../taskQuery';

interface TaskManagementProps {
  projects: Project[];
  projectTasks: Record<string, ProjectTask[]>;
  onCreateTask: (projectId: string, input: TaskInput) => void;
  onUpdateTask: (projectId: string, taskId: string, updates: Partial<ProjectTask>) => void;
  onDeleteTask: (projectId: string, taskId: string) => void;
}

export function TaskManagement({ projects, projectTasks, onCreateTask, onUpdateTask, onDeleteTask }: TaskManagementProps) {
  const [query, setQuery] = useState('');
  const [projectFilter, setProjectFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [assignee, setAssignee] = useState('all');
  const [due, setDue] = useState('all');
  const [sort, setSort] = useState('due');
  const [mine, setMine] = useState(false);
  const [page, setPage] = useState(1);
  const [createProjectId, setCreateProjectId] = useState('');
  const [editing, setEditing] = useState<{ projectId: string; task: ProjectTask } | null>(null);

  const rows = useMemo(() => queryTasks(projects, projectTasks, { query, project: projectFilter, status: statusFilter, priority: priorityFilter, assignee, due, mine, sort }), [projects, projectTasks, query, projectFilter, statusFilter, priorityFilter, assignee, due, mine, sort]);
  const result = paginateTasks(rows, page, 5);

  return (
    <section aria-labelledby="task-management-title" className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div><h1 id="task-management-title" className="text-2xl font-semibold tracking-tight text-slate-950">Quản lý công việc</h1><p className="mt-1 text-sm text-slate-500">Tìm kiếm, lọc và cập nhật công việc trong các dự án bạn tham gia.</p></div>
        <button type="button" disabled={!projects.some(project => !project.archived)} onClick={() => setCreateProjectId(projects.find(project => !project.archived)?.id ?? '')} className="min-h-11 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white">+ Tạo công việc</button>
      </div>

      {createProjectId && <div><label htmlFor="create-task-project" className="text-sm font-medium text-slate-800">Dự án chứa công việc</label><select id="create-task-project" value={createProjectId} onChange={event => setCreateProjectId(event.target.value)} className="ml-3 min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm">{projects.filter(project => !project.archived).map(project => <option key={project.id} value={project.id}>{project.title}</option>)}</select><div className="mt-3"><CreateTask key={createProjectId} members={projects.find(project => project.id === createProjectId)?.members ?? TEAM_MEMBERS} onCancel={() => setCreateProjectId('')} onCreate={input => { onCreateTask(createProjectId, input); setCreateProjectId(''); }} /></div></div>}

      <div onChange={() => setPage(1)} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-4">
        <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Tìm công việc..." aria-label="Tìm công việc" className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-blue-600" />
        <select value={projectFilter} onChange={event => setProjectFilter(event.target.value)} aria-label="Lọc theo dự án" className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm"><option value="all">Tất cả dự án</option>{projects.map(project => <option key={project.id} value={project.id}>{project.title}</option>)}</select>
        <select value={statusFilter} onChange={event => setStatusFilter(event.target.value)} aria-label="Lọc theo trạng thái" className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm"><option value="all">Tất cả trạng thái</option><option>Cần làm</option><option>Đang làm</option><option>Hoàn thành</option></select>
        <select value={priorityFilter} onChange={event => setPriorityFilter(event.target.value)} aria-label="Lọc theo ưu tiên" className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm"><option value="all">Tất cả ưu tiên</option><option>Thấp</option><option>Trung bình</option><option>Cao</option></select>
        <select value={assignee} onChange={event => setAssignee(event.target.value)} aria-label="Lọc theo người phụ trách" className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm"><option value="all">Tất cả người phụ trách</option>{TEAM_MEMBERS.map(member => <option key={member}>{member}</option>)}</select>
        <select value={due} onChange={event => setDue(event.target.value)} aria-label="Lọc theo hạn" className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm"><option value="all">Tất cả thời hạn</option><option value="overdue">Quá hạn</option><option value="soon">7 ngày tới</option></select>
        <select value={sort} onChange={event => setSort(event.target.value)} aria-label="Sắp xếp công việc" className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm"><option value="due">Theo hạn</option><option value="priority">Theo ưu tiên</option><option value="status">Theo trạng thái</option></select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={mine} onChange={event => setMine(event.target.checked)} />Công việc của tôi</label>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {rows.length === 0 ? <p className="p-10 text-center text-sm text-slate-500">Không tìm thấy công việc phù hợp.</p> : <div className="divide-y divide-slate-100">{result.items.map(({ project, task }) => <article key={`${project.id}-${task.id}`} className="grid gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_160px_110px_130px_auto] lg:items-center">
          <div><p className="text-sm font-semibold text-slate-900">{task.title}</p><p className="mt-1 text-xs text-slate-500">{project.title} · {task.description || 'Chưa có mô tả'}</p>{task.todos?.length ? <div className="mt-2 flex flex-wrap gap-2">{task.todos.map(todo => <label key={todo.id} className="flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-600"><input type="checkbox" checked={todo.isDone} onChange={() => onUpdateTask(project.id, task.id, { todos: task.todos?.map(item => item.id === todo.id ? { ...item, isDone: !item.isDone } : item) })} className="accent-blue-600" />{todo.content}</label>)}</div> : null}</div>
          <p className="text-xs text-slate-600">{task.assignee}</p><span className="text-xs text-slate-600">{task.status}</span><span className="text-xs text-slate-600">{task.priority} · {task.dueDate}</span>
          <div className="flex gap-2"><button type="button" onClick={() => onUpdateTask(project.id, task.id, { status: task.status === 'Hoàn thành' ? 'Cần làm' : 'Hoàn thành' })} className="min-h-11 rounded-lg border px-3 text-xs font-semibold">{task.status === 'Hoàn thành' ? 'Mở lại' : 'Hoàn thành'}</button><button type="button" onClick={() => setEditing({ projectId: project.id, task: { ...task, assignees: task.assignees ?? [task.assignee] } })} className="min-h-11 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700">Sửa</button><button type="button" onClick={() => onDeleteTask(project.id, task.id)} className="min-h-11 rounded-lg border border-rose-200 px-3 text-xs font-semibold text-rose-700">Xóa</button></div>
        </article>)}</div>}
      </div>
      <div className="flex items-center justify-end gap-3 text-sm"><button type="button" disabled={result.page === 1} onClick={() => setPage(result.page - 1)} className="rounded border px-3 py-2 disabled:opacity-40">Trước</button><span>Trang {result.page}/{result.pageCount} · {result.total} công việc</span><button type="button" disabled={result.page === result.pageCount} onClick={() => setPage(result.page + 1)} className="rounded border px-3 py-2 disabled:opacity-40">Tiếp</button></div>

      {editing && <form onSubmit={event => { event.preventDefault(); if (!editing.task.title.trim() || !editing.task.assignees?.length) return; onUpdateTask(editing.projectId, editing.task.id, { ...editing.task, title: editing.task.title.trim(), assignee: editing.task.assignees.join(', ') }); setEditing(null); }} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"><div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-5"><h2 className="text-lg font-semibold">Sửa công việc</h2><div className="mt-4 space-y-3">
        <label className="block text-sm">Tên công việc<input value={editing.task.title} onChange={event => setEditing({ ...editing, task: { ...editing.task, title: event.target.value } })} className="min-h-11 w-full rounded-lg border px-3" required /></label>
        <label className="block text-sm">Mô tả<textarea value={editing.task.description ?? ''} onChange={event => setEditing({ ...editing, task: { ...editing.task, description: event.target.value } })} className="min-h-24 w-full rounded-lg border p-3" /></label>
        <label className="block text-sm">Trạng thái<select value={editing.task.status} onChange={event => setEditing({ ...editing, task: { ...editing.task, status: event.target.value as ProjectTask['status'] } })} className="min-h-11 w-full rounded-lg border px-3"><option>Cần làm</option><option>Đang làm</option><option>Hoàn thành</option></select></label>
        <label className="block text-sm">Ưu tiên<select value={editing.task.priority} onChange={event => setEditing({ ...editing, task: { ...editing.task, priority: event.target.value as ProjectTask['priority'] } })} className="min-h-11 w-full rounded-lg border px-3"><option>Thấp</option><option>Trung bình</option><option>Cao</option></select></label>
        <label className="block text-sm">Hạn hoàn thành<input type="date" value={/^\d{4}-\d{2}-\d{2}$/.test(editing.task.dueDate) ? editing.task.dueDate : ''} onChange={event => setEditing({ ...editing, task: { ...editing.task, dueDate: event.target.value } })} className="min-h-11 w-full rounded-lg border px-3" /></label>
        <fieldset><legend className="text-sm">Người được phân công</legend>{(projects.find(project => project.id === editing.projectId)?.members ?? TEAM_MEMBERS).map(member => <label key={member} className="mr-3 inline-flex gap-1 text-sm"><input type="checkbox" checked={(editing.task.assignees ?? [editing.task.assignee]).includes(member)} onChange={event => { const current = editing.task.assignees ?? [editing.task.assignee]; setEditing({ ...editing, task: { ...editing.task, assignees: event.target.checked ? [...current, member] : current.filter(item => item !== member) } }); }} />{member}</label>)}</fieldset>
        </div><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setEditing(null)} className="min-h-11 rounded-lg border px-4 text-sm">Hủy</button><button type="submit" className="min-h-11 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white">Lưu</button></div></div></form>}
    </section>
  );
}
