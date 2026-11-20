import { useState } from 'react';
import { NotificationManagement, type AppNotification } from '../notifications/components/NotificationManagement';
import { CreateProject } from '../projects/components/CreateProject';
import { ProjectCard } from '../projects/components/ProjectCard';
import { ProjectDetail } from '../projects/components/ProjectDetail';
import { createProject, createTask, PROJECTS, PROJECT_TASKS, type ProjectInput, type ProjectTask, type TaskInput } from '../projects/projects';
import { AccountSettings } from '../settings/components/AccountSettings';
import { TaskManagement } from '../tasks/components/TaskManagement';
import { UserManagement } from '../users/components/UserManagement';

interface HomeProps {
  route: string;
  onNavigate: (route: string) => void;
  onLogout: () => void;
}

interface TaskItem {
  id: string;
  code: string;
  title: string;
  dueText: string;
  dueType: 'urgent' | 'warning' | 'normal' | 'done';
  assignee: string;
  assigneeColor: string;
  isCompleted: boolean;
  isMine: boolean;
}

const INITIAL_TASKS: TaskItem[] = [
  {
    id: 't1',
    code: 'TF-442',
    title: 'Tối ưu hóa thời gian tải Dashboard và Widget số liệu',
    dueText: 'Hôm nay, 17:00',
    dueType: 'urgent',
    assignee: 'LN',
    assigneeColor: 'bg-blue-100 text-blue-700',
    isCompleted: false,
    isMine: true,
  },
  {
    id: 't2',
    code: 'TF-388',
    title: 'Kiểm thử bảo mật luồng xác thực 2FA SMS & App',
    dueText: 'Ngày mai',
    dueType: 'normal',
    assignee: 'VM',
    assigneeColor: 'bg-emerald-100 text-emerald-700',
    isCompleted: false,
    isMine: false,
  },
  {
    id: 't3',
    code: 'TF-412',
    title: 'Soạn thảo tài liệu API Endpoint hướng dẫn đối tác',
    dueText: '26/10',
    dueType: 'normal',
    assignee: 'MT',
    assigneeColor: 'bg-sky-100 text-sky-800',
    isCompleted: false,
    isMine: false,
  },
  {
    id: 't4',
    code: 'TF-501',
    title: 'Cập nhật hình ảnh banner sự kiện ra mắt Q4',
    dueText: 'Hôm nay, 16:30',
    dueType: 'warning',
    assignee: 'PA',
    assigneeColor: 'bg-amber-100 text-amber-700',
    isCompleted: false,
    isMine: false,
  },
  {
    id: 't5',
    code: 'TF-430',
    title: 'Họp đồng bộ yêu cầu sản phẩm Sprint 15',
    dueText: 'Đã xong',
    dueType: 'done',
    assignee: 'LN',
    assigneeColor: 'bg-blue-100 text-blue-700',
    isCompleted: true,
    isMine: true,
  },
];

const INITIAL_NOTIFICATIONS: AppNotification[] = [
  { id: '1', title: 'Công việc đã hoàn thành', body: 'Minh Tuấn đã hoàn thành kiểm thử Webhook', time: '10 phút trước', read: false },
  { id: '2', title: 'Bạn được phân công', body: 'Phương Anh đã giao cho bạn công việc chuẩn bị tài liệu Q4', time: '35 phút trước', read: false },
  { id: '3', title: 'Nhắc hạn công việc', body: 'Cuộc họp Review Sprint 14 diễn ra lúc 14:00', time: '2 giờ trước', read: true },
];

export function Home({ route, onNavigate, onLogout }: HomeProps) {
  const [tasks, setTasks] = useState<TaskItem[]>(INITIAL_TASKS);
  const [taskFilter, setTaskFilter] = useState<'all' | 'mine'>('all');
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [activeNav, setActiveNav] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [projects, setProjects] = useState(PROJECTS);
  const [projectFilter, setProjectFilter] = useState('active');
  const [projectTasks, setProjectTasks] = useState<Record<string, ProjectTask[]>>(() =>
    Object.fromEntries(Object.entries(PROJECT_TASKS).map(([id, items]) => [id, [...items]]))
  );
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
  const [feedback, setFeedback] = useState('');

  const toggleTask = (id: string) => {
    setTasks(prev =>
      prev.map(t =>
        t.id === id
          ? { ...t, isCompleted: !t.isCompleted, dueType: !t.isCompleted ? 'done' : 'normal', dueText: !t.isCompleted ? 'Đã xong' : 'Hôm nay' }
          : t
      )
    );
  };

  const filteredTasks = tasks.filter(t => (taskFilter === 'mine' ? t.isMine : true));
  const unreadCount = notifications.filter(n => !n.read).length;
  const selectedProject = projects.find(project => project.id === route.split('/')[1]);
  const addNotification = (title: string, body: string) => setNotifications(current => [{ id: `n-${Date.now()}`, title, body, time: 'Vừa xong', read: false }, ...current]);
  const handleCreateProject = (input: ProjectInput) => {
    const project = createProject(input, `p-${Date.now()}`);
    setProjects(current => [project, ...current]);
    setFeedback('Đã tạo dự án thành công.');
    onNavigate(`projects/${project.id}`);
  };
  const handleCreateTask = (projectId: string, input: TaskInput) => {
    const project = projects.find(item => item.id === projectId);
    if (!project || project.archived || (input.assignees ?? [input.assignee]).some(member => !(project.members ?? ['Linh Nguyễn', 'Minh Tuấn', 'Phương Anh', 'Văn Minh']).includes(member))) throw new Error('Invalid project members');
    const task = { ...createTask(input, `TF-${Date.now()}`), createdBy: 'Linh Nguyễn' };
    const nextTasks = [...(projectTasks[projectId] ?? []), task];
    setProjectTasks(current => ({ ...current, [projectId]: nextTasks }));
    setProjects(current => current.map(project => {
      if (project.id !== projectId) return project;
      const completed = nextTasks.filter(item => item.status === 'Hoàn thành').length;
      return {
        ...project,
        tasksCount: `${completed}/${nextTasks.length} công việc`,
        progress: Math.round(completed / nextTasks.length * 100),
      };
    }));
    setFeedback('Đã tạo và phân công công việc.');
    addNotification('Công việc mới được phân công', `${task.title} đã được giao cho ${task.assignee}.`);
  };
  const handleUpdateProject = (projectId: string, input: ProjectInput) => {
    const validated = createProject(input, projectId);
    setProjects(current => current.map(project => project.id === projectId ? { ...project, ...input, title: validated.title, description: validated.description } : project));
    setFeedback('Đã cập nhật dự án.');
  };
  const handleDeleteProject = (projectId: string) => {
    if (!window.confirm('Bạn có chắc muốn xóa dự án này?')) return;
    setProjects(current => current.filter(project => project.id !== projectId));
    setProjectTasks(current => Object.fromEntries(Object.entries(current).filter(([id]) => id !== projectId)));
    setFeedback('Đã xóa dự án.');
    onNavigate('projects');
  };
  const handleUpdateTask = (projectId: string, taskId: string, updates: Partial<ProjectTask>) => {
    const nextTasks = (projectTasks[projectId] ?? []).map(task => task.id === taskId ? { ...task, ...updates } : task);
    setProjectTasks(current => ({ ...current, [projectId]: nextTasks }));
    const completed = nextTasks.filter(task => task.status === 'Hoàn thành').length;
    setProjects(current => current.map(project => project.id === projectId ? { ...project, tasksCount: `${completed}/${nextTasks.length} công việc`, progress: nextTasks.length ? Math.round(completed / nextTasks.length * 100) : 0 } : project));
    setFeedback('Đã cập nhật công việc.');
    addNotification('Công việc đã được cập nhật', `${updates.title ?? 'Một công việc'} vừa có thay đổi.`);
  };
  const handleDeleteTask = (projectId: string, taskId: string) => {
    if (!window.confirm('Bạn có chắc muốn xóa công việc này?')) return;
    const nextTasks = (projectTasks[projectId] ?? []).filter(task => task.id !== taskId);
    setProjectTasks(current => ({ ...current, [projectId]: nextTasks }));
    const completed = nextTasks.filter(task => task.status === 'Hoàn thành').length;
    setProjects(current => current.map(project => project.id === projectId ? { ...project, tasksCount: `${completed}/${nextTasks.length} công việc`, progress: nextTasks.length ? Math.round(completed / nextTasks.length * 100) : 0 } : project));
    setFeedback('Đã xóa công việc.');
    addNotification('Công việc đã bị xóa', `Một công việc trong dự án vừa được xóa.`);
  };

  return (
    <div className="min-h-screen bg-[#f2f4f7] text-slate-800 font-sans flex antialiased">
      {/* --------------------------------------------------------- */}
      {/* LEFT SIDEBAR                                              */}
      {/* --------------------------------------------------------- */}
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/60 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed lg:sticky top-0 left-0 h-screen w-64 bg-white text-slate-600 flex flex-col justify-between z-50 transition-transform duration-200 border-r border-slate-200 shrink-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-4 flex flex-col gap-5 overflow-y-auto">
          {/* Logo Brand */}
          <div className="flex items-center gap-3 px-1 pt-1">
            <div className="flex items-center justify-center w-9 h-9 bg-blue-700 text-white rounded-lg">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 11l3 3L22 4" />
                <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
              </svg>
            </div>
            <div className="flex flex-col">
              <span className="text-base font-bold text-slate-950 tracking-tight leading-tight">TaskFlow</span>
              <span className="text-[11px] text-slate-500 font-medium">Quản trị dự án</span>
            </div>
          </div>

          {/* Workspace Switcher */}
          <div className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition cursor-pointer">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-md bg-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 21h18" />
                  <path d="M9 8h1" />
                  <path d="M9 12h1" />
                  <path d="M9 16h1" />
                  <path d="M14 8h1" />
                  <path d="M14 12h1" />
                  <path d="M14 16h1" />
                  <path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16" />
                </svg>
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-semibold text-slate-900 truncate">Alpha TechCorp</span>
                <span className="text-[11px] text-slate-500 truncate">Công nghệ & Phần mềm</span>
              </div>
            </div>
            <svg className="w-4 h-4 text-slate-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M7 15l5 5 5-5M7 9l5-5 5 5" />
            </svg>
          </div>

          {/* Navigation Section: Không gian làm việc */}
          <div className="flex flex-col gap-1">
            <div className="text-xs font-medium text-slate-500 px-3 py-1">
              Không gian làm việc
            </div>

            <button
              onClick={() => onNavigate('home')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                route === 'home' && activeNav === 'overview'
                  ? 'bg-slate-100 text-slate-950 font-semibold'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="7" height="7" />
                  <rect x="14" y="3" width="7" height="7" />
                  <rect x="14" y="14" width="7" height="7" />
                  <rect x="3" y="14" width="7" height="7" />
                </svg>
                <span>Tổng quan</span>
              </div>
            </button>

            <button
              onClick={() => onNavigate('projects')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                route.startsWith('projects')
                  ? 'bg-slate-100 text-slate-950 font-semibold'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                </svg>
                <span>Dự án của tôi</span>
              </div>
            </button>

            <button
              onClick={() => onNavigate('tasks')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                route === 'tasks'
                  ? 'bg-slate-100 text-slate-950 font-semibold'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
                <span>Công việc</span>
              </div>
              <span className="bg-slate-100 text-slate-600 text-[10px] font-semibold px-1.5 py-0.5 rounded-full border border-slate-200">
                12
              </span>
            </button>

            <button
              onClick={() => onNavigate('notifications')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                route === 'notifications'
                  ? 'bg-slate-100 text-slate-950 font-semibold'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="4" y="3" width="4" height="18" rx="1" />
                  <rect x="10" y="3" width="4" height="11" rx="1" />
                  <rect x="16" y="3" width="4" height="14" rx="1" />
                </svg>
                <span>Thông báo</span>
              </div>
            </button>

            <button
              onClick={() => onNavigate('users')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                route === 'users'
                  ? 'bg-slate-100 text-slate-950 font-semibold'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
                <span>Quản trị người dùng</span>
              </div>
            </button>

          </div>
        </div>

        {/* Bottom Section: Hệ thống */}
        <div className="p-4 border-t border-slate-200 flex flex-col gap-1">
          <div className="text-xs font-medium text-slate-500 px-3 py-1">
            Hệ thống
          </div>
          <button
            onClick={() => onNavigate('settings')}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-950 transition cursor-pointer"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
            <span>Hồ sơ & Cài đặt</span>
          </button>

          <button
            onClick={() => setActiveNav('help')}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-950 transition cursor-pointer"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            <span>Trợ giúp & Phản hồi</span>
          </button>
        </div>
      </aside>

      {/* --------------------------------------------------------- */}
      {/* MAIN VIEWPORT                                             */}
      {/* --------------------------------------------------------- */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* TOP NAVBAR */}
        <header className="sticky top-0 z-30 bg-[#f8fafc]/90 backdrop-blur-md border-b border-slate-200/90 h-15 px-4 sm:px-6 flex items-center justify-between gap-4">
          {/* Mobile menu trigger + Search bar */}
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-200 transition cursor-pointer"
              aria-label="Mở menu"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>

            <div className="relative w-full">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </div>
              <input
                type="text"
                placeholder="Tìm kiếm dự án, công việc, thành viên..."
                className="w-full pl-9 pr-12 py-1.5 bg-slate-100 hover:bg-slate-100/80 focus:bg-white text-xs sm:text-sm text-slate-800 placeholder-slate-400 rounded-lg border border-slate-200 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition"
              />
              <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none">
                <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-white border border-slate-200 rounded">
                  ⌘ K
                </kbd>
              </div>
            </div>
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            {/* Team Avatars Stack */}
            <div className="hidden sm:flex items-center -space-x-1.5">
              <div className="w-7 h-7 rounded-full bg-slate-800 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
                TH
              </div>
              <div className="w-7 h-7 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
                VM
              </div>
              <div className="w-7 h-7 rounded-full bg-slate-200 text-slate-600 text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
                +5
              </div>
            </div>

            {/* Quick Action Button: + Tạo mới */}
            <button onClick={() => onNavigate('tasks')} className="flex items-center gap-1.5 bg-slate-950 hover:bg-slate-800 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition cursor-pointer">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              <span>Tạo mới</span>
            </button>

            {/* Notification Bell */}
            <div className="relative">
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 rounded-lg transition relative cursor-pointer"
                aria-label="Thông báo"
              >
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full ring-2 ring-white" />
                )}
              </button>

              {/* Notification Dropdown */}
              {showNotifications && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-lg z-50 overflow-hidden">
                  <div className="p-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800">Thông báo</span>
                    <button type="button" onClick={() => setNotifications(current => current.map(notification => ({ ...notification, read: true })))} className="text-[11px] font-medium text-blue-600 cursor-pointer hover:underline">
                      Đánh dấu đã đọc
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.map(n => (
                      <button type="button" key={n.id} onClick={() => setNotifications(current => current.map(notification => notification.id === n.id ? { ...notification, read: true } : notification))} className={`block w-full p-3 text-left hover:bg-slate-50 transition cursor-pointer ${n.read ? 'bg-white' : 'bg-blue-50/60'}`}>
                        <p className="text-xs font-semibold text-slate-800">{n.title}</p>
                        <p className="mt-0.5 text-xs text-slate-600 leading-snug">{n.body}</p>
                        <span className="text-[10px] text-slate-400 mt-1 block">{n.time}</span>
                      </button>
                    ))}
                  </div>
                  <button type="button" onClick={() => { setShowNotifications(false); onNavigate('notifications'); }} className="min-h-11 w-full border-t border-slate-100 text-xs font-semibold text-blue-700">Xem tất cả thông báo</button>
                </div>
              )}
            </div>

            {/* User Profile Pill */}
            <div className="relative">
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center gap-2.5 pl-1.5 pr-2 py-1 hover:bg-slate-200/50 rounded-lg transition cursor-pointer"
              >
                <div className="w-8 h-8 rounded-full bg-slate-300 overflow-hidden ring-1 ring-slate-300">
                  <img
                    src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&auto=format&fit=crop&q=80"
                    alt="Linh Nguyễn"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="hidden md:flex flex-col text-left">
                  <span className="text-xs font-bold text-slate-900 leading-tight">Linh Nguyễn</span>
                  <span className="text-[10px] text-slate-500 leading-tight">Quản trị viên</span>
                </div>
                <svg className="w-3.5 h-3.5 text-slate-400 hidden md:block" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </button>

              {/* User Menu Dropdown (with Logout) */}
              {showUserMenu && (
                <div className="absolute right-0 mt-2 w-48 bg-white border border-slate-200 rounded-xl shadow-lg z-50 py-1">
                  <div className="px-3 py-2 border-b border-slate-100">
                    <p className="text-xs font-semibold text-slate-800">Linh Nguyễn</p>
                    <p className="text-[11px] text-slate-400 truncate">linh.nguyen@alphacorp.vn</p>
                  </div>
                  <button
                    onClick={() => {
                      setShowUserMenu(false);
                      onNavigate('settings');
                    }}
                    className="w-full px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                    Hồ sơ cá nhân
                  </button>
                  <button
                    onClick={() => {
                      setShowUserMenu(false);
                      onNavigate('settings');
                    }}
                    className="w-full px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="12" cy="12" r="3" />
                      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
                    </svg>
                    Cài đặt tài khoản
                  </button>
                  <div className="border-t border-slate-100 my-1" />
                  <button
                    onClick={onLogout}
                    className="w-full px-3 py-2 text-left text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer font-medium"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                      <polyline points="16 17 21 12 16 7" />
                      <line x1="21" y1="12" x2="9" y2="12" />
                    </svg>
                    Đăng xuất
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* --------------------------------------------------------- */}
        {/* DASHBOARD CONTENT BODY                                    */}
        {/* --------------------------------------------------------- */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto flex flex-col gap-6">
          {feedback && <div role="status" className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><span>{feedback}</span><button type="button" onClick={() => setFeedback('')} className="min-h-11 px-2 font-semibold">Đóng</button></div>}
          {route === 'tasks' ? (
            <TaskManagement projects={projects} projectTasks={projectTasks} onCreateTask={handleCreateTask} onUpdateTask={handleUpdateTask} onDeleteTask={handleDeleteTask} />
          ) : route === 'notifications' ? (
            <NotificationManagement notifications={notifications} onMarkRead={id => setNotifications(current => current.map(notification => notification.id === id ? { ...notification, read: true } : notification))} onMarkAllRead={() => setNotifications(current => current.map(notification => ({ ...notification, read: true })))} />
          ) : route === 'users' ? (
            <UserManagement />
          ) : route === 'settings' ? (
            <AccountSettings />
          ) : route.startsWith('projects') ? (
            route === 'projects/new' ? (
              <CreateProject onCancel={() => onNavigate('projects')} onCreate={handleCreateProject} />
            ) : selectedProject ? (
              <ProjectDetail
                project={selectedProject}
                tasks={projectTasks[selectedProject.id] ?? []}
                onBack={() => onNavigate('projects')}
                onCreateTask={input => handleCreateTask(selectedProject.id, input)}
                onUpdateProject={input => handleUpdateProject(selectedProject.id, input)}
                onDeleteProject={() => handleDeleteProject(selectedProject.id)}
                onArchive={() => { if (window.confirm(selectedProject.archived ? 'Khôi phục dự án này?' : 'Lưu trữ dự án này?')) setProjects(current => current.map(project => project.id === selectedProject.id ? { ...project, archived: !project.archived } : project)); }}
              />
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                  <div>
                    <h1 className="text-2xl font-semibold tracking-tight text-slate-950">Tất cả dự án</h1>
                    <p className="text-sm text-slate-500 mt-1">
                      Theo dõi tiến độ của {projects.length} dự án trong không gian Alpha TechCorp.
                    </p>
                  </div>
                  <button onClick={() => onNavigate('projects/new')} className="self-start sm:self-auto flex min-h-11 items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                      <line x1="12" y1="5" x2="12" y2="19" />
                      <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                    Tạo dự án
                  </button>
                </div>

                <div className="grid grid-cols-3 divide-x divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white">
                  <div className="p-4 sm:p-5"><p className="text-xs text-slate-500">Đang hoạt động</p><p className="mt-2 text-2xl">{projects.filter(project => !project.archived).length}</p></div>
                  <div className="p-4 sm:p-5"><p className="text-xs text-slate-500">Đã lưu trữ</p><p className="mt-2 text-2xl">{projects.filter(project => project.archived).length}</p></div>
                  <div className="p-4 sm:p-5"><p className="text-xs text-slate-500">Tổng dự án</p><p className="mt-2 text-2xl">{projects.length}</p></div>
                </div>

                <section aria-labelledby="project-list-title">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 id="project-list-title" className="text-base font-semibold text-slate-950">Danh sách dự án</h2>
                    <select aria-label="Lọc trạng thái dự án" value={projectFilter} onChange={event => setProjectFilter(event.target.value)} className="rounded-lg border border-slate-300 p-2 text-sm"><option value="active">Đang hoạt động</option><option value="archived">Đã lưu trữ</option><option value="all">Tất cả</option></select>
                    <span className="text-xs text-slate-500">{projects.length} dự án</span>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {!projects.some(project => projectFilter === 'all' || (projectFilter === 'archived' ? project.archived : !project.archived)) && <p className="text-sm text-slate-500">Không có dự án phù hợp.</p>}
                    {projects.filter(project => projectFilter === 'all' || (projectFilter === 'archived' ? project.archived : !project.archived)).map(project => (
                      <ProjectCard key={project.id} project={project} onSelect={() => onNavigate(`projects/${project.id}`)} />
                    ))}
                  </div>
                </section>
              </>
            )
          ) : (
            <>
          {/* Greeting Banner */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-baseline gap-2">
                <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
                  Tổng quan công việc
                </h1>
                <span className="text-xs sm:text-sm text-slate-500">
                  Thứ Tư, 24 Tháng 10
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Hôm nay bạn có 5 công việc cần hoàn thành và 2 dự án sắp đến hạn.
              </p>
            </div>

            <button onClick={() => onNavigate('projects/new')} className="self-start sm:self-auto flex min-h-11 items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950 sm:text-sm">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              <span>Tạo dự án</span>
            </button>
          </div>

          {/* 4 Metric Cards Row */}
          <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-slate-200 bg-white divide-x divide-y divide-slate-200 lg:grid-cols-4 lg:divide-y-0">
            {/* Card 1: Đang thực hiện */}
            <div className="p-4 sm:p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Đang thực hiện</span>
              </div>
              <div className="mt-3 mb-4 flex items-baseline gap-1.5">
                <span className="text-2xl font-medium tabular-nums text-slate-950">28</span>
                <span className="text-xs text-slate-500 font-medium">nhiệm vụ</span>
              </div>
              <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                <div className="bg-blue-600 h-full w-[65%] rounded-full" />
              </div>
            </div>

            {/* Card 2: Đúng tiến độ */}
            <div className="p-4 sm:p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Đúng tiến độ</span>
              </div>
              <div className="mt-3 mb-4 flex items-baseline gap-1.5">
                <span className="text-2xl font-medium tabular-nums text-slate-950">86.4%</span>
                <span className="text-xs text-slate-500 font-medium">tỷ lệ</span>
              </div>
              <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                <div className="bg-teal-600 h-full w-[86.4%] rounded-full" />
              </div>
            </div>

            {/* Card 3: Sắp đến hạn (48h) */}
            <div className="p-4 sm:p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Sắp đến hạn (48h)</span>
                <span className="text-amber-600 font-bold bg-amber-50 px-1.5 py-0.5 rounded text-[11px]">
                  3 khẩn cấp
                </span>
              </div>
              <div className="mt-3 mb-4 flex items-baseline gap-1.5">
                <span className="text-2xl font-medium tabular-nums text-slate-950">5</span>
                <span className="text-xs text-slate-500 font-medium">công việc</span>
              </div>
              <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                <div className="bg-amber-500 h-full w-[40%] rounded-full" />
              </div>
            </div>

            {/* Card 4: Dự án kích hoạt */}
            <div className="p-4 sm:p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Dự án kích hoạt</span>
              </div>
              <div className="mt-3 mb-4 flex items-baseline gap-1.5">
                <span className="text-2xl font-medium tabular-nums text-slate-950">6/8</span>
                <span className="text-xs text-slate-500 font-medium">dự án</span>
              </div>
              <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                <div className="bg-blue-700 h-full w-[75%] rounded-full" />
              </div>
            </div>
          </div>

          {/* Main 2-Column Section */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* ----------------------------------------------------- */}
            {/* LEFT 8 COLS: Dự án đang theo dõi & Công việc ưu tiên */}
            {/* ----------------------------------------------------- */}
            <div className="lg:col-span-8 flex flex-col gap-6">
              {/* SECTION: Dự án đang theo dõi */}
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900">Dự án gần đây</h2>
                    <span className="text-[11px] font-semibold px-2 py-0.5 bg-slate-200/80 text-slate-700 rounded-full">
                      3 hoạt động
                    </span>
                  </div>
                  <button
                    onClick={() => onNavigate('projects')}
                    className="min-h-11 px-2 text-xs font-semibold text-slate-700 hover:text-slate-950 hover:underline transition cursor-pointer"
                  >
                    Xem tất cả →
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  {projects.slice(0, 3).map(project => (
                    <ProjectCard key={project.id} project={project} onSelect={() => onNavigate(`projects/${project.id}`)} />
                  ))}
                </div>
              </div>

              {/* SECTION: Công việc ưu tiên hôm nay */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900">Công việc gần đây & ưu tiên</h2>
                    <span className="text-[11px] font-semibold px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full border border-slate-200/60">
                      5 việc
                    </span>
                  </div>

                  {/* Filter Tabs */}
                  <div className="flex items-center bg-slate-100 p-0.5 rounded-lg text-xs font-semibold">
                    <button
                      onClick={() => setTaskFilter('all')}
                      className={`px-3 py-1 rounded-md transition cursor-pointer ${
                        taskFilter === 'all'
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      Tất cả
                    </button>
                    <button
                      onClick={() => setTaskFilter('mine')}
                      className={`px-3 py-1 rounded-md transition cursor-pointer ${
                        taskFilter === 'mine'
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      Của tôi
                    </button>
                  </div>
                </div>

                {/* Tasks Checklist */}
                <div className="divide-y divide-slate-100">
                  {filteredTasks.map(t => (
                    <div
                      key={t.id}
                      onClick={() => toggleTask(t.id)}
                      className="py-3 sm:py-3.5 flex items-center justify-between gap-3 group cursor-pointer hover:bg-slate-50/60 -mx-2 px-2 rounded-lg transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={t.isCompleted}
                          onChange={() => {}} // handled by parent div
                          className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 cursor-pointer accent-blue-600 shrink-0"
                        />
                        <span
                          className={`text-xs sm:text-sm font-medium transition truncate ${
                            t.isCompleted ? 'line-through text-slate-400' : 'text-slate-800'
                          }`}
                        >
                          {t.title}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 sm:gap-4 shrink-0 text-right">
                        <span
                          className={`text-[11px] sm:text-xs font-semibold ${
                            t.dueType === 'urgent'
                              ? 'text-rose-600'
                              : t.dueType === 'warning'
                              ? 'text-amber-600'
                              : 'text-slate-400'
                          }`}
                        >
                          {t.dueText}
                        </span>
                        <span className="font-mono text-[11px] sm:text-xs text-slate-400">
                          {t.code}
                        </span>
                        <div
                          className={`w-6 h-6 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 ${t.assigneeColor}`}
                        >
                          {t.assignee}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* ----------------------------------------------------- */}
            {/* RIGHT 4 COLS: Sprint Progress, Upcoming & Team Activity */}
            {/* ----------------------------------------------------- */}
            <div className="lg:col-span-4 flex flex-col gap-5">
              {/* Card 1: Tiến độ Sprint #14 */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-slate-900">Tiến độ Sprint #14</h3>
                  <span className="text-base font-extrabold text-blue-600">68%</span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden mb-3">
                  <div className="bg-blue-600 h-full w-[68%] rounded-full" />
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                  <span>32 / 47 tasks</span>
                  <span>Còn 3 ngày</span>
                </div>
              </div>

              {/* Card 2: Lịch sắp tới */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs">
                <div className="flex items-center justify-between mb-3.5">
                  <h3 className="text-sm font-bold text-slate-900">Lịch sắp tới</h3>
                  <svg className="w-4 h-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                </div>

                <div className="flex flex-col divide-y divide-slate-100">
                  <div className="py-2.5 first:pt-0 flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-semibold text-slate-900 leading-snug">
                        Daily Standup Frontend
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">09:30 • Google Meet</p>
                    </div>
                    <span className="text-xs font-semibold text-blue-600">15p</span>
                  </div>

                  <div className="py-2.5 flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-semibold text-slate-900 leading-snug">
                        Review Thiết kế Sprint 14
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">14:00 • Phòng A2</p>
                    </div>
                    <span className="text-xs font-semibold text-blue-600">45p</span>
                  </div>

                  <div className="py-2.5 last:pb-0 flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-semibold text-slate-900 leading-snug">
                        Release Alpha Build v3.0
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">28/10 • Cột mốc</p>
                    </div>
                    <svg className="w-4 h-4 text-amber-500" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
                      <line x1="4" y1="22" x2="4" y2="15" stroke="currentColor" strokeWidth="2" />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Card 3: Hoạt động nhóm */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs">
                <div className="flex items-center justify-between mb-3.5">
                  <h3 className="text-sm font-bold text-slate-900">Hoạt động nhóm</h3>
                  <span className="text-[11px] font-medium text-slate-400">Gần đây</span>
                </div>

                <div className="flex flex-col gap-3">
                  <div className="flex items-start gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-teal-100 text-teal-700 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      MT
                    </div>
                    <div className="text-xs leading-relaxed">
                      <p className="text-slate-700">
                        <span className="font-semibold text-slate-900">Minh Tuấn</span> hoàn thành{' '}
                        <span className="text-blue-600 font-medium">Kiểm thử Webhook</span>
                      </p>
                      <span className="text-[10px] text-slate-400 block mt-0.5">10 phút trước</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-amber-100 text-amber-700 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      PA
                    </div>
                    <div className="text-xs leading-relaxed">
                      <p className="text-slate-700">
                        <span className="font-semibold text-slate-900">Phương Anh</span> tải lên{' '}
                        <span className="text-slate-800 font-medium">kế hoạch Q4.pdf</span>
                      </p>
                      <span className="text-[10px] text-slate-400 block mt-0.5">35 phút trước</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
