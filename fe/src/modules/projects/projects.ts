// Kiểu dữ liệu theo response của backend (be/README.md).

export type TaskStatus = 'Cần làm' | 'Đang làm' | 'Bị chặn' | 'Hoàn thành';
export type TaskPriority = 'Thấp' | 'Trung bình' | 'Cao' | 'Khẩn cấp';
export type ProjectRole = 'owner' | 'admin' | 'member' | 'viewer';

export const TASK_STATUSES: TaskStatus[] = ['Cần làm', 'Đang làm', 'Bị chặn', 'Hoàn thành'];
export const TASK_PRIORITIES: TaskPriority[] = ['Thấp', 'Trung bình', 'Cao', 'Khẩn cấp'];
export const PROJECT_ROLES: { value: ProjectRole; label: string }[] = [
  { value: 'admin', label: 'Quản lý' },
  { value: 'member', label: 'Thành viên' },
  { value: 'viewer', label: 'Người xem' },
];

export interface UserSummary {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
}

export interface ProjectMember extends UserSummary {
  role: ProjectRole;
  roleLabel: string;
  joinedAt: string;
}

export interface TodoItem {
  id: string;
  content: string;
  isDone: boolean;
  position: number;
}

export interface ProjectTask {
  id: string;
  projectId: string;
  projectTitle?: string;
  title: string;
  description: string;
  status: TaskStatus;
  statusCode: string;
  priority: TaskPriority;
  priorityCode: string;
  dueDate: string;
  completedAt: string | null;
  assignee: string;
  assignees: string[];
  assigneeIds: string[];
  assigneeList: UserSummary[];
  createdById: string | null;
  createdBy?: string;
  todos: TodoItem[];
  featureFlagId: string | null;
  featureFlag: TaskFeatureFlag | null;
  createdAt: string;
  updatedAt: string;
  permissions?: { canEdit: boolean; canDelete: boolean };
}

export interface TaskInput {
  title: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string | null;
  assigneeIds?: string[];
  todos?: string[];
  featureFlagId?: string | null;
}

/** Feature flag gắn trên công việc (chỉ có tên, không có key). */
export interface TaskFeatureFlag {
  id: string;
  name: string;
  enabled: boolean;
  /** Flag đã bị xóa (xóa mềm) nhưng công việc vẫn giữ liên kết. */
  deleted: boolean;
}

export interface Project {
  id: string;
  title: string;
  description: string;
  ownerId: string;
  owner: string | null;
  members: string[];
  memberList: ProjectMember[];
  myRole: ProjectRole | null;
  startDate: string | null;
  endDate: string | null;
  archived: boolean;
  archivedAt: string | null;
  totalTasks: number;
  completedTasks: number;
  tasksCount: string;
  progress: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectDetailData extends Project {
  permissions: { canEdit: boolean; canManage: boolean; canDelete: boolean };
  tasks: ProjectTask[];
}

export interface ProjectInput {
  title: string;
  description: string;
  startDate?: string | null;
  endDate?: string | null;
  members?: string[];
}

export interface FeatureFlag {
  id: string;
  projectId: string;
  /** Lưu trong CSDL, không hiển thị trên UI. */
  key: string;
  name: string;
  description: string;
  enabled: boolean;
  updatedAt: string;
}

export const STATUS_STYLES: Record<TaskStatus, string> = {
  'Cần làm': 'bg-slate-100 text-slate-700',
  'Đang làm': 'bg-blue-50 text-blue-800',
  'Bị chặn': 'bg-amber-50 text-amber-800',
  'Hoàn thành': 'bg-emerald-50 text-emerald-800',
};

/** Số ngày (tính cả hôm nay) được coi là "sắp đến hạn". */
export const DUE_SOON_DAYS = 3;

export type DeadlineState =
  | { kind: 'overdue'; days: number }
  | { kind: 'soon'; days: number }
  | null;

/** Tình trạng hạn chót của công việc chưa hoàn thành: trễ hạn / sắp đến hạn / bình thường (null). */
export function deadlineState(task: Pick<ProjectTask, 'status' | 'dueDate'>, today = todayISO()): DeadlineState {
  if (task.status === 'Hoàn thành' || !task.dueDate) return null;
  const due = task.dueDate.slice(0, 10);
  const days = Math.round((Date.parse(`${due}T00:00:00`) - Date.parse(`${today}T00:00:00`)) / 86_400_000);
  if (Number.isNaN(days)) return null;
  if (days < 0) return { kind: 'overdue', days: -days };
  if (days < DUE_SOON_DAYS) return { kind: 'soon', days };
  return null;
}

/** "2026-12-16" -> "16/12/2026" */
export function formatDate(value?: string | null) {
  if (!value) return '—';
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}

/** Ngày hôm nay theo giờ máy, dạng YYYY-MM-DD. */
export function todayISO(offsetDays = 0, referenceDate = new Date()) {
  const date = new Date(referenceDate);
  date.setDate(date.getDate() + offsetDays);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function initials(name?: string | null) {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return ((parts.length > 1 ? parts[parts.length - 2][0] : '') + parts[parts.length - 1][0]).toUpperCase();
}
