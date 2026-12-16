import type { FeatureFlag, Project, ProjectDetailData, ProjectInput, ProjectMember, ProjectRole, ProjectTask, TaskInput, TodoItem, UserSummary } from '../../modules/projects/projects';
import type { SessionTokens, SessionUser } from '../auth/session';
import { API_URL, request, requestRaw, type Paged } from './client';

export { API_URL, ApiError, errorMessage, storeSession } from './client';

export interface AuthPayload {
  user: SessionUser;
  session: SessionTokens | null;
  needsEmailConfirmation?: boolean;
  message?: string;
}

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  time: string;
  read: boolean;
  projectId: string | null;
  taskId: string | null;
  createdAt: string;
}

export interface AdminUser extends SessionUser {
  statusReason: string | null;
  createdAt: string;
}

export interface TaskQuery {
  projectId?: string;
  status?: string;
  priority?: string;
  assigneeId?: string;
  mine?: boolean;
  due?: string;
  q?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
}

const json = (method: string, body?: unknown) => ({ method, body });

export const authApi = {
  login: (email: string, password: string) => request<AuthPayload>('/api/auth/login', { ...json('POST', { email, password }), auth: false }),
  register: (fullName: string, email: string, password: string, confirmPassword: string) =>
    request<AuthPayload>('/api/auth/register', {
      ...json('POST', { fullName, email, password, confirmPassword, redirectTo: `${window.location.origin}/#login` }),
      auth: false,
    }),
  exchange: (code: string) => request<AuthPayload>('/api/auth/exchange', { ...json('POST', { code }), auth: false }),
  logout: (refreshToken: string) => request<void>('/api/auth/logout', json('POST', { refreshToken })),
  forgotPassword: (email: string) =>
    request<{ message: string }>('/api/auth/forgot-password', {
      ...json('POST', { email, redirectTo: `${window.location.origin}/#forgot-password` }),
      auth: false,
    }),
  resetPassword: (code: string, password: string, confirmPassword: string) =>
    request<{ message: string }>('/api/auth/reset-password', { ...json('POST', { code, password, confirmPassword }), auth: false }),
  changePassword: (body: { currentPassword?: string; newPassword: string; confirmPassword: string; refreshToken?: string }) =>
    request<{ message: string }>('/api/auth/change-password', json('POST', body)),
  /** URL bắt đầu đăng nhập Google; BE sẽ chuyển hướng về `returnTo` kèm ?auth_code= */
  googleUrl: (returnTo = `${window.location.origin}/#home`) =>
    `${API_URL}/api/auth/google?redirect=1&redirectTo=${encodeURIComponent(returnTo)}`,
};

export const meApi = {
  get: () => request<SessionUser>('/api/me'),
  update: (body: Partial<Pick<SessionUser, 'fullName' | 'avatarUrl' | 'notifyInApp' | 'notifyEmail'>>) =>
    request<SessionUser>('/api/me', json('PATCH', body)),
};

export interface SearchResults {
  projects: { id: string; title: string; description: string; archived: boolean }[];
  tasks: { id: string; title: string; status: string; dueDate: string; projectId: string; projectTitle: string }[];
  users: UserSummary[];
}

export const searchApi = {
  all: (q: string) => request<SearchResults>('/api/search', { query: { q, limit: 5 } }),
};

export const usersApi = {
  search: (q: string, projectId?: string) => request<UserSummary[]>('/api/users/search', { query: { q, projectId, limit: 8 } }),
};

export const projectsApi = {
  list: (archived: 'true' | 'false' | 'all' = 'all') => request<Project[]>('/api/projects', { query: { archived } }),
  get: (id: string) => request<ProjectDetailData>(`/api/projects/${id}`),
  create: (input: ProjectInput) => request<Project>('/api/projects', json('POST', input)),
  update: (id: string, input: Partial<ProjectInput> & { archived?: boolean }) => request<Project>(`/api/projects/${id}`, json('PATCH', input)),
  remove: (id: string) => request<void>(`/api/projects/${id}`, json('DELETE')),
  members: (id: string) => request<ProjectMember[]>(`/api/projects/${id}/members`),
  addMember: (id: string, user: string, role: ProjectRole) =>
    request<ProjectMember[]>(`/api/projects/${id}/members`, json('POST', user.includes('@') ? { email: user, role } : { userId: user, role })),
  updateMember: (id: string, userId: string, role: ProjectRole) => request<ProjectMember[]>(`/api/projects/${id}/members/${userId}`, json('PATCH', { role })),
  removeMember: (id: string, userId: string) => request<void>(`/api/projects/${id}/members/${userId}`, json('DELETE')),
  createTask: (id: string, input: TaskInput) => request<ProjectTask>(`/api/projects/${id}/tasks`, json('POST', input)),
};

export const tasksApi = {
  list: (query: TaskQuery) => requestRaw<Paged<ProjectTask[]>>('/api/tasks', { query: { ...query } }),
  get: (id: string) => request<ProjectTask>(`/api/tasks/${id}`),
  update: (id: string, input: Partial<TaskInput>) => request<ProjectTask>(`/api/tasks/${id}`, json('PATCH', input)),
  remove: (id: string) => request<void>(`/api/tasks/${id}`, json('DELETE')),
  addTodo: (id: string, content: string) => request<TodoItem>(`/api/tasks/${id}/todos`, json('POST', { content })),
  updateTodo: (id: string, todoId: string, body: Partial<Pick<TodoItem, 'content' | 'isDone'>>) =>
    request<TodoItem>(`/api/tasks/${id}/todos/${todoId}`, json('PATCH', body)),
  removeTodo: (id: string, todoId: string) => request<void>(`/api/tasks/${id}/todos/${todoId}`, json('DELETE')),
};

export const flagsApi = {
  list: (projectId: string) => request<FeatureFlag[]>(`/api/projects/${projectId}/feature-flags`),
  create: (projectId: string, body: { key: string; name?: string; description?: string; enabled?: boolean }) =>
    request<FeatureFlag>(`/api/projects/${projectId}/feature-flags`, json('POST', body)),
  update: (projectId: string, id: string, body: Partial<Pick<FeatureFlag, 'enabled' | 'name' | 'description'>>) =>
    request<FeatureFlag>(`/api/projects/${projectId}/feature-flags/${id}`, json('PATCH', body)),
  remove: (projectId: string, id: string) => request<void>(`/api/projects/${projectId}/feature-flags/${id}`, json('DELETE')),
};

export const notificationsApi = {
  list: () => requestRaw<Paged<AppNotification[]>>('/api/notifications', { query: { pageSize: 50 } }),
  markRead: (id: string) => request<AppNotification>(`/api/notifications/${id}/read`, json('PATCH', {})),
  markAllRead: () => request<{ unreadCount: number }>('/api/notifications/read-all', json('POST')),
};

export const adminApi = {
  listUsers: (q: string) => requestRaw<Paged<AdminUser[]>>('/api/admin/users', { query: { q, pageSize: 100 } }),
  createUser: (body: { fullName: string; email: string; role: string; password?: string }) =>
    requestRaw<{ data: AdminUser; message?: string }>('/api/admin/users', json('POST', body)),
  updateUser: (id: string, body: { role?: string; status?: string; fullName?: string }) => request<AdminUser>(`/api/admin/users/${id}`, json('PATCH', body)),
  deleteUser: (id: string) => request<AdminUser>(`/api/admin/users/${id}`, json('DELETE')),
};
