import type { Project, ProjectTask } from '../projects/projects';

type Options = { query?: string; project?: string; status?: string; priority?: string; assignee?: string; due?: string; mine?: boolean; sort?: string };
const dateValue = (date: string) => {
  const full = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const legacy = date.match(/^(\d{2})\/(\d{2})$/);
  // shortcut: legacy mock dates lack a year, replace fixtures with full dates when real data is connected.
  const year = full ? +full[1] : new Date().getFullYear();
  const month = full ? +full[2] : legacy ? +legacy[2] : 0;
  const day = full ? +full[3] : legacy ? +legacy[1] : 0;
  const parsed = new Date(year, month - 1, day);
  return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day ? parsed.getTime() : Infinity;
};
export function queryTasks(projects: Project[], tasks: Record<string, ProjectTask[]>, options: Options) {
  const today = new Date();
  const todayValue = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const priority = { 'Cao': 0, 'Trung bình': 1, 'Thấp': 2 };
  const status = { 'Cần làm': 0, 'Đang làm': 1, 'Hoàn thành': 2 };
  return projects.flatMap(project => (tasks[project.id] ?? []).map(task => ({ project, task }))).filter(({ project, task }) => {
    const assignees = task.assignees ?? [task.assignee];
    const due = dateValue(task.dueDate);
    return `${task.title} ${task.description ?? ''} ${task.assignee} ${project.title}`.toLowerCase().includes((options.query ?? '').toLowerCase())
      && (!options.project || options.project === 'all' || project.id === options.project)
      && (!options.status || options.status === 'all' || task.status === options.status)
      && (!options.priority || options.priority === 'all' || task.priority === options.priority)
      && (!options.assignee || options.assignee === 'all' || assignees.includes(options.assignee))
      && (!options.mine || assignees.includes('Linh Nguyễn') || task.createdBy === 'Linh Nguyễn')
      && (!options.due || options.due === 'all' || (options.due === 'overdue' ? due < todayValue : due >= todayValue && due < todayValue + 8 * 86400000));
  }).sort((a, b) => options.sort === 'priority' ? priority[a.task.priority] - priority[b.task.priority] : options.sort === 'status' ? status[a.task.status] - status[b.task.status] : dateValue(a.task.dueDate) - dateValue(b.task.dueDate));
}
export function paginateTasks<T>(rows: T[], page: number, pageSize: number) {
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.max(1, Math.min(page, pageCount));
  return { items: rows.slice((current - 1) * pageSize, current * pageSize), page: current, pageCount, total: rows.length };
}
