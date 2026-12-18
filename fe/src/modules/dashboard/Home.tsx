import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage, notificationsApi, projectsApi, tasksApi, type AppNotification } from '../../shared/api';
import { useSession } from '../../shared/auth/session';
import { GlobalSearch } from '../../shared/components/GlobalSearch';
import { KanbanBoard } from '../kanban/components/KanbanBoard';
import { LoadingState, Spinner } from '../../shared/components/LoadingIndicator';
import { NotificationManagement } from '../notifications/components/NotificationManagement';
import { CreateProject } from '../projects/components/CreateProject';
import { ProjectCard } from '../projects/components/ProjectCard';
import { ProjectDetail } from '../projects/components/ProjectDetail';
import { formatDate, initials, todayISO, type Project, type ProjectInput, type ProjectTask, type UserSummary } from '../projects/projects';
import { AccountSettings } from '../settings/components/AccountSettings';
import { TaskDetailModal } from '../tasks/components/TaskDetailModal';
import { TaskManagement } from '../tasks/components/TaskManagement';
import { UserManagement } from '../users/components/UserManagement';

interface HomeProps {
  route: string;
  onNavigate: (route: string) => void;
  onLogout: () => void;
}

type Feedback = { type: 'success' | 'error'; text: string } | null;

const AVATAR_COLORS = ['bg-blue-100 text-blue-700', 'bg-emerald-100 text-emerald-700', 'bg-sky-100 text-sky-800', 'bg-amber-100 text-amber-700', 'bg-teal-100 text-teal-700', 'bg-rose-100 text-rose-700'];
const avatarColor = (id: string) => AVATAR_COLORS[[...id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % AVATAR_COLORS.length];
const NOTIFICATION_POLL_MS = 60_000;

/** Nhãn hạn chót cho dashboard. */
function dueInfo(task: ProjectTask, today: string, tomorrow: string): { text: string; type: 'urgent' | 'warning' | 'normal' | 'done' } {
  if (task.status === 'Hoàn thành') return { text: 'Đã xong', type: 'done' };
  if (!task.dueDate) return { text: 'Không hạn', type: 'normal' };
  if (task.dueDate < today) return { text: `Trễ hạn ${formatDate(task.dueDate).slice(0, 5)}`, type: 'urgent' };
  if (task.dueDate === today) return { text: 'Hôm nay', type: 'warning' };
  if (task.dueDate === tomorrow) return { text: 'Ngày mai', type: 'normal' };
  return { text: formatDate(task.dueDate).slice(0, 5), type: 'normal' };
}

export function Home({ route, onNavigate, onLogout }: HomeProps) {
  const session = useSession();
  const me = session!.user;
  const isAdmin = me.roleCode === 'admin';
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [taskFilter, setTaskFilter] = useState<'all' | 'mine'>('all');
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [activeNav, setActiveNav] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectsLoaded, setProjectsLoaded] = useState(false);
  const [projectsError, setProjectsError] = useState('');
  const [projectFilter, setProjectFilter] = useState('active');
  const [tasks, setTasks] = useState<ProjectTask[]>([]);
  const [tasksLoaded, setTasksLoaded] = useState(false);
  const [tasksError, setTasksError] = useState('');
  const [{ notifications, unreadCount }, setNotificationSnapshot] = useState({
    notifications: [] as AppNotification[],
    unreadCount: 0,
  });
  const [notificationsLoaded, setNotificationsLoaded] = useState(false);
  const [notificationsError, setNotificationsError] = useState('');
  const [feedback, setFeedbackState] = useState<Feedback>(null);
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [selectedUser, setSelectedUser] = useState<UserSummary | null>(null);
  const [taskAssigneePreset, setTaskAssigneePreset] = useState<string | null>(null);
  const [togglingTaskIds, setTogglingTaskIds] = useState<string[]>([]);
  const [markingAllRead, setMarkingAllRead] = useState(false);
  const [markingReadIds, setMarkingReadIds] = useState<string[]>([]);
  const hasLoadedProjectsRef = useRef(false);
  const hasLoadedTasksRef = useRef(false);
  const hasLoadedNotificationsRef = useRef(false);
  const notificationRequestId = useRef(0);

  const setFeedback = useCallback((text?: string, type: 'success' | 'error' = 'success') => {
    if (text) setFeedbackState({ type, text });
  }, []);
  const showError = useCallback((error: unknown) => setFeedback(errorMessage(error), 'error'), [setFeedback]);

  const loadProjects = useCallback(
    () =>
      projectsApi
        .list('all')
        .then(data => {
          hasLoadedProjectsRef.current = true;
          setProjects(data);
          setProjectsError('');
        })
        .catch(error => {
          showError(error);
          if (!hasLoadedProjectsRef.current) setProjectsError(errorMessage(error));
        })
        .finally(() => setProjectsLoaded(true)),
    [showError],
  );
  // Dữ liệu cho dashboard: công việc trong các dự án đang hoạt động
  const loadTasks = useCallback(
    () =>
      tasksApi
        .list({ pageSize: 100, sort: 'due' })
        .then(result => {
          hasLoadedTasksRef.current = true;
          setTasks(result.data);
          setTasksError('');
        })
        .catch(error => {
          showError(error);
          if (!hasLoadedTasksRef.current) setTasksError(errorMessage(error));
        })
        .finally(() => setTasksLoaded(true)),
    [showError],
  );
  const loadNotifications = useCallback(
    () => {
      const requestId = ++notificationRequestId.current;
      return notificationsApi
        .list()
        .then(result => {
          if (requestId !== notificationRequestId.current) return;
          hasLoadedNotificationsRef.current = true;
          setNotificationSnapshot({ notifications: result.data, unreadCount: result.meta.unreadCount ?? 0 });
          setNotificationsError('');
        })
        .catch(error => {
          if (requestId !== notificationRequestId.current) return;
          if (!hasLoadedNotificationsRef.current) setNotificationsError(errorMessage(error));
        })
        .finally(() => {
          if (requestId === notificationRequestId.current) setNotificationsLoaded(true);
        });
    },
    [],
  );

  const retryProjects = () => {
    setProjectsLoaded(false);
    setProjectsError('');
    loadProjects();
  };
  const retryTasks = () => {
    setTasksLoaded(false);
    setTasksError('');
    loadTasks();
  };
  const retryNotifications = () => {
    setNotificationsLoaded(false);
    setNotificationsError('');
    loadNotifications();
  };

  useEffect(() => { loadProjects(); loadTasks(); }, [loadProjects, loadTasks]);
  useEffect(() => {
    const nextMidnight = new Date(currentDate);
    nextMidnight.setHours(24, 0, 0, 0);
    const timer = setTimeout(() => setCurrentDate(new Date()), nextMidnight.getTime() - Date.now());
    return () => clearTimeout(timer);
  }, [currentDate]);

  useEffect(() => {
    loadNotifications();
    const timer = setInterval(loadNotifications, NOTIFICATION_POLL_MS);
    return () => {
      clearInterval(timer);
      notificationRequestId.current += 1;
    };
  }, [loadNotifications]);

  /** Sau mỗi thay đổi: tải lại dự án, công việc, thông báo và hiện thông điệp. */
  const refreshAll = useCallback((message?: string) => {
    loadProjects();
    loadTasks();
    loadNotifications();
    setFeedback(message);
  }, [loadProjects, loadTasks, loadNotifications, setFeedback]);

  const isMine = (task: ProjectTask) => task.assigneeIds.includes(me.id) || task.createdById === me.id;
  const openTasks = tasks.filter(task => task.status !== 'Hoàn thành');
  const today = todayISO(0, currentDate);
  const tomorrow = todayISO(1, currentDate);
  const dueSoonLimit = todayISO(2, currentDate);
  const endingSoonLimit = todayISO(7, currentDate);
  const overdueTasks = openTasks.filter(task => task.dueDate && task.dueDate < today);
  const dueSoonTasks = openTasks.filter(task => task.dueDate && task.dueDate >= today && task.dueDate <= dueSoonLimit);
  const inProgressCount = tasks.filter(task => task.status === 'Đang làm').length;
  const onTrackRate = openTasks.length ? Math.round(((openTasks.length - overdueTasks.length) / openTasks.length) * 1000) / 10 : 100;
  const activeProjects = projects.filter(project => !project.archived);
  const doneCount = tasks.length - openTasks.length;
  const overallProgress = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;
  const myOpenCount = openTasks.filter(isMine).length;
  const todayCount = openTasks.filter(task => isMine(task) && task.dueDate && task.dueDate <= today).length;
  const projectsEndingSoon = activeProjects.filter(project => project.endDate && project.endDate >= today && project.endDate <= endingSoonLimit).length;
  const upcoming = openTasks.filter(task => task.dueDate && task.dueDate >= today).slice(0, 4);
  const filteredList = tasks.filter(task => (taskFilter === 'mine' ? isMine(task) : true));
  const filteredTasks = [...filteredList.filter(task => task.status !== 'Hoàn thành'), ...filteredList.filter(task => task.status === 'Hoàn thành')].slice(0, 6);
  const todayLabel = currentDate.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' });

  const selectedProjectId = route.startsWith('projects/') && route !== 'projects/new' ? route.split('/')[1] : null;

  const toggleTask = async (task: ProjectTask) => {
    if (togglingTaskIds.includes(task.id)) return;
    setTogglingTaskIds(current => [...current, task.id]);
    try {
      await tasksApi.update(task.id, { status: task.status === 'Hoàn thành' ? 'Cần làm' : 'Hoàn thành' });
      await Promise.all([loadProjects(), loadTasks(), loadNotifications()]);
    } catch (error) {
      showError(error);
    } finally {
      setTogglingTaskIds(current => current.filter(id => id !== task.id));
    }
  };

  const handleCreateProject = async (input: ProjectInput) => {
    const project = await projectsApi.create(input);
    refreshAll('Đã tạo dự án thành công.');
    onNavigate(`projects/${project.id}`);
  };

  const markRead = async (id: string) => {
    if (markingAllRead || markingReadIds.includes(id)) return;
    setMarkingReadIds(current => [...current, id]);
    try {
      await notificationsApi.markRead(id);
      setNotificationSnapshot(current => {
        if (!current.notifications.some(item => item.id === id && !item.read)) return current;
        return {
          notifications: current.notifications.map(item => item.id === id ? { ...item, read: true } : item),
          unreadCount: Math.max(0, current.unreadCount - 1),
        };
      });
      loadNotifications();
    } catch (error) {
      showError(error);
    } finally {
      setMarkingReadIds(current => current.filter(item => item !== id));
    }
  };

  const markAllRead = async () => {
    if (markingAllRead || markingReadIds.length > 0 || unreadCount === 0) return;
    setMarkingAllRead(true);
    try {
      const result = await notificationsApi.markAllRead();
      setNotificationSnapshot(current => ({
        notifications: current.notifications.map(item => ({ ...item, read: true })),
        unreadCount: result?.unreadCount ?? 0,
      }));
      loadNotifications();
    } catch (error) {
      showError(error);
    } finally {
      setMarkingAllRead(false);
    }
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
                <span className="text-xs font-semibold text-slate-900 truncate">Không gian của {me.fullName}</span>
                <span className="text-[11px] text-slate-500 truncate">
                  {!projectsLoaded ? 'Đang tải dự án...' : `${activeProjects.length} dự án đang hoạt động`}
                </span>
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
              onClick={() => { setTaskAssigneePreset(null); onNavigate('tasks'); }}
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
              {myOpenCount > 0 && (
                <span className="bg-slate-100 text-slate-600 text-[10px] font-semibold px-1.5 py-0.5 rounded-full border border-slate-200" title="Công việc chưa xong của bạn">
                  {myOpenCount}
                </span>
              )}
            </button>

            <button
              onClick={() => onNavigate('kanban')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                route === 'kanban' || route.startsWith('kanban/')
                  ? 'bg-slate-100 text-slate-950 font-semibold'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <line x1="9" y1="3" x2="9" y2="21" />
                  <line x1="15" y1="3" x2="15" y2="21" />
                </svg>
                <span>Bảng Kanban</span>
              </div>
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
              {unreadCount > 0 && (
                <span className="bg-red-50 text-red-600 text-[10px] font-semibold px-1.5 py-0.5 rounded-full border border-red-200">{unreadCount}</span>
              )}
            </button>

            {isAdmin && <button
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
            </button>}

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

            <GlobalSearch
              onOpenProject={projectId => onNavigate(`projects/${projectId}`)}
              onOpenTask={setOpenTaskId}
              onOpenUser={setSelectedUser}
            />
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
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
                    <button
                      type="button"
                      onClick={markAllRead}
                      disabled={unreadCount === 0 || markingAllRead || markingReadIds.length > 0 || !notificationsLoaded}
                      aria-busy={markingAllRead || undefined}
                      className="text-[11px] font-medium text-blue-600 hover:underline disabled:opacity-40 disabled:no-underline"
                    >
                      {markingAllRead ? (
                        <span role="status" className="inline-flex items-center gap-1">
                          <Spinner className="h-3 w-3" />
                          Đang cập nhật...
                        </span>
                      ) : (
                        'Đánh dấu đã đọc'
                      )}
                    </button>
                  </div>
                  <div aria-busy={!notificationsLoaded || markingAllRead} className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {!notificationsLoaded ? (
                      <div className="p-4 text-center">
                        <LoadingState label="Đang tải thông báo..." className="text-xs" />
                      </div>
                    ) : notificationsError && !notifications.length ? (
                      <div className="p-4 text-center space-y-2">
                        <p role="alert" className="text-xs text-rose-700">{notificationsError}</p>
                        <button
                          type="button"
                          onClick={retryNotifications}
                          className="rounded-md border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Thử lại
                        </button>
                      </div>
                    ) : !notifications.length ? (
                      <p className="p-4 text-center text-xs text-slate-500">Chưa có thông báo nào.</p>
                    ) : (
                      notifications.slice(0, 10).map(n => {
                        const isMarking = markingReadIds.includes(n.id);
                        return (
                          <button
                            type="button"
                            key={n.id}
                            disabled={isMarking || markingAllRead}
                            aria-busy={isMarking || undefined}
                            onClick={() => {
                              if (!n.read) markRead(n.id);
                              if (n.projectId) {
                                setShowNotifications(false);
                                onNavigate(`projects/${n.projectId}`);
                              }
                            }}
                            className={`block w-full p-3 text-left hover:bg-slate-50 transition disabled:opacity-70 ${n.read ? 'bg-white' : 'bg-blue-50/60'}`}
                          >
                            <p className="text-xs font-semibold text-slate-800">{n.title}</p>
                            <p className="mt-0.5 text-xs text-slate-600 leading-snug">{n.body}</p>
                            <span className="text-[10px] text-slate-400 mt-1 block">{n.time}</span>
                            {isMarking && (
                              <span role="status" className="mt-1 inline-flex items-center gap-1 text-[10px] text-blue-600">
                                <Spinner className="h-2.5 w-2.5" />
                                Đang đánh dấu đã đọc...
                              </span>
                            )}
                          </button>
                        );
                      })
                    )}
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
                <div className={`w-8 h-8 rounded-full overflow-hidden ring-1 ring-slate-300 flex items-center justify-center text-[11px] font-bold ${avatarColor(me.id)}`}>
                  {me.avatarUrl ? (
                    <img src={me.avatarUrl} alt={me.fullName} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  ) : initials(me.fullName)}
                </div>
                <div className="hidden md:flex flex-col text-left">
                  <span className="text-xs font-bold text-slate-900 leading-tight">{me.fullName}</span>
                  <span className="text-[10px] text-slate-500 leading-tight">{isAdmin ? 'Quản trị viên' : 'Thành viên'}</span>
                </div>
                <svg className="w-3.5 h-3.5 text-slate-400 hidden md:block" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </button>

              {/* User Menu Dropdown (with Logout) */}
              {showUserMenu && (
                <div className="absolute right-0 mt-2 w-48 bg-white border border-slate-200 rounded-xl shadow-lg z-50 py-1">
                  <div className="px-3 py-2 border-b border-slate-100">
                    <p className="text-xs font-semibold text-slate-800">{me.fullName}</p>
                    <p className="text-[11px] text-slate-400 truncate">{me.email}</p>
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
          {feedback && <div role="status" className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${feedback.type === 'error' ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}><span>{feedback.text}</span><button type="button" onClick={() => setFeedbackState(null)} className="min-h-11 px-2 font-semibold">Đóng</button></div>}
          {route === 'tasks' ? (
            <TaskManagement key={taskAssigneePreset ?? 'all'} projects={projects} onChanged={refreshAll} initialAssigneeId={taskAssigneePreset ?? undefined} />
          ) : route === 'kanban' || route.startsWith('kanban/') ? (
            <KanbanBoard
              projects={projects}
              projectsLoaded={projectsLoaded}
              projectId={route.startsWith('kanban/') ? route.slice('kanban/'.length) : null}
              currentUserId={me.id}
              onSelectProject={projectId => onNavigate(`kanban/${projectId}`)}
              onOpenProject={projectId => onNavigate(`projects/${projectId}`)}
              onCreateProject={() => onNavigate('projects/new')}
              onChanged={refreshAll}
            />
          ) : route === 'notifications' ? (
            <NotificationManagement
              notifications={notifications}
              loading={!notificationsLoaded}
              error={notificationsError}
              onRetry={retryNotifications}
              markingAllRead={markingAllRead}
              markingReadIds={markingReadIds}
              onMarkRead={markRead}
              onMarkAllRead={markAllRead}
              onOpenProject={projectId => onNavigate(`projects/${projectId}`)}
            />
          ) : route === 'users' ? (
            <UserManagement />
          ) : route === 'settings' ? (
            <AccountSettings />
          ) : route.startsWith('projects') ? (
            route === 'projects/new' ? (
              <CreateProject onCancel={() => onNavigate('projects')} onCreate={handleCreateProject} />
            ) : selectedProjectId ? (
              <ProjectDetail
                key={selectedProjectId}
                projectId={selectedProjectId}
                currentUserId={me.id}
                onBack={() => onNavigate('projects')}
                onChanged={refreshAll}
                onDeleted={() => { refreshAll('Đã xóa dự án.'); onNavigate('projects'); }}
              />
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                  <div>
                    <h1 className="text-2xl font-semibold tracking-tight text-slate-950">Tất cả dự án</h1>
                    <p className="text-sm text-slate-500 mt-1">
                      {!projectsLoaded
                        ? 'Đang tải dự án...'
                        : projectsError && !projects.length
                          ? 'Không thể tải danh sách dự án.'
                          : `Theo dõi tiến độ của ${projects.length} dự án bạn tham gia.`}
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
                  <div className="p-4 sm:p-5"><p className="text-xs text-slate-500">Đang hoạt động</p><p className="mt-2 text-2xl">{projectsLoaded ? projects.filter(project => !project.archived).length : '—'}</p></div>
                  <div className="p-4 sm:p-5"><p className="text-xs text-slate-500">Đã lưu trữ</p><p className="mt-2 text-2xl">{projectsLoaded ? projects.filter(project => project.archived).length : '—'}</p></div>
                  <div className="p-4 sm:p-5"><p className="text-xs text-slate-500">Tổng dự án</p><p className="mt-2 text-2xl">{projectsLoaded ? projects.length : '—'}</p></div>
                </div>

                <section aria-labelledby="project-list-title">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 id="project-list-title" className="text-base font-semibold text-slate-950">Danh sách dự án</h2>
                    <select aria-label="Lọc trạng thái dự án" value={projectFilter} onChange={event => setProjectFilter(event.target.value)} className="rounded-lg border border-slate-300 p-2 text-sm"><option value="active">Đang hoạt động</option><option value="archived">Đã lưu trữ</option><option value="all">Tất cả</option></select>
                    <span className="text-xs text-slate-500">{projectsLoaded ? `${projects.length} dự án` : 'Đang tải...'}</span>
                  </div>
                  <div aria-busy={!projectsLoaded} className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {!projectsLoaded ? (
                      <div className="col-span-full rounded-lg border border-slate-200 bg-white p-8 text-center">
                        <LoadingState label="Đang tải danh sách dự án..." />
                      </div>
                    ) : projectsError && !projects.length ? (
                      <div className="col-span-full rounded-lg border border-rose-200 bg-rose-50 p-6 text-center space-y-3">
                        <p role="alert" className="text-sm text-rose-700">{projectsError}</p>
                        <button
                          type="button"
                          onClick={retryProjects}
                          className="min-h-10 rounded-lg border border-rose-300 bg-white px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                        >
                          Thử lại
                        </button>
                      </div>
                    ) : !projects.some(project => projectFilter === 'all' || (projectFilter === 'archived' ? project.archived : !project.archived)) ? (
                      <p className="text-sm text-slate-500">Không có dự án phù hợp.</p>
                    ) : (
                      projects
                        .filter(project => projectFilter === 'all' || (projectFilter === 'archived' ? project.archived : !project.archived))
                        .map(project => (
                          <ProjectCard key={project.id} project={project} onSelect={() => onNavigate(`projects/${project.id}`)} />
                        ))
                    )}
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
                <span className="text-xs sm:text-sm text-slate-500 first-letter:uppercase">
                  {todayLabel}
                </span>
              </div>
              {!projectsLoaded || !tasksLoaded ? (
                <LoadingState label="Đang tải tổng quan công việc..." className="mt-1 text-xs sm:text-sm" />
              ) : (
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  Xin chào {me.fullName}! Bạn có {todayCount} công việc cần hoàn thành hôm nay (kể cả trễ hạn) và {projectsEndingSoon} dự án sắp kết thúc trong 7 ngày.
                </p>
              )}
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
            <div className="p-4 sm:p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Đang thực hiện</span>
              </div>
              <div className="mt-3 mb-4 flex items-baseline gap-1.5">
                <span className="text-2xl font-medium tabular-nums text-slate-950">{tasksLoaded ? inProgressCount : '—'}</span>
                <span className="text-xs text-slate-500 font-medium">/ {tasksLoaded ? openTasks.length : '—'} việc chưa xong</span>
              </div>
              <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                <div className="bg-blue-600 h-full rounded-full" style={{ width: `${tasksLoaded && openTasks.length ? (inProgressCount / openTasks.length) * 100 : 0}%` }} />
              </div>
            </div>

            <div className="p-4 sm:p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Đúng tiến độ</span>
                {tasksLoaded && overdueTasks.length > 0 && <span className="text-rose-600 font-bold bg-rose-50 px-1.5 py-0.5 rounded text-[11px]">{overdueTasks.length} trễ hạn</span>}
              </div>
              <div className="mt-3 mb-4 flex items-baseline gap-1.5">
                <span className="text-2xl font-medium tabular-nums text-slate-950">{tasksLoaded ? `${onTrackRate}%` : '—'}</span>
                <span className="text-xs text-slate-500 font-medium">tỷ lệ</span>
              </div>
              <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                <div className="bg-teal-600 h-full rounded-full" style={{ width: `${tasksLoaded ? onTrackRate : 0}%` }} />
              </div>
            </div>

            <div className="p-4 sm:p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Sắp đến hạn (48h)</span>
                {tasksLoaded && dueSoonTasks.some(task => task.priority === 'Cao' || task.priority === 'Khẩn cấp') && (
                  <span className="text-amber-600 font-bold bg-amber-50 px-1.5 py-0.5 rounded text-[11px]">
                    {dueSoonTasks.filter(task => task.priority === 'Cao' || task.priority === 'Khẩn cấp').length} ưu tiên cao
                  </span>
                )}
              </div>
              <div className="mt-3 mb-4 flex items-baseline gap-1.5">
                <span className="text-2xl font-medium tabular-nums text-slate-950">{tasksLoaded ? dueSoonTasks.length : '—'}</span>
                <span className="text-xs text-slate-500 font-medium">công việc</span>
              </div>
              <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                <div className="bg-amber-500 h-full rounded-full" style={{ width: `${tasksLoaded && openTasks.length ? (dueSoonTasks.length / openTasks.length) * 100 : 0}%` }} />
              </div>
            </div>

            <div className="p-4 sm:p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Dự án hoạt động</span>
              </div>
              <div className="mt-3 mb-4 flex items-baseline gap-1.5">
                <span className="text-2xl font-medium tabular-nums text-slate-950">{projectsLoaded ? `${activeProjects.length}/${projects.length}` : '—'}</span>
                <span className="text-xs text-slate-500 font-medium">dự án</span>
              </div>
              <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                <div className="bg-blue-700 h-full rounded-full" style={{ width: `${projectsLoaded && projects.length ? (activeProjects.length / projects.length) * 100 : 0}%` }} />
              </div>
            </div>
          </div>

          {/* Main 2-Column Section */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 flex flex-col gap-6">
              {/* SECTION: Dự án gần đây */}
              <div aria-busy={!projectsLoaded} className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900">Dự án gần đây</h2>
                    <span className="text-[11px] font-semibold px-2 py-0.5 bg-slate-200/80 text-slate-700 rounded-full">
                      {projectsLoaded ? `${activeProjects.length} hoạt động` : 'Đang tải...'}
                    </span>
                  </div>
                  <button
                    onClick={() => onNavigate('projects')}
                    className="min-h-11 px-2 text-xs font-semibold text-slate-700 hover:text-slate-950 hover:underline transition cursor-pointer"
                  >
                    Xem tất cả →
                  </button>
                </div>

                {!projectsLoaded ? (
                  <div className="rounded-lg border border-slate-200 bg-white p-6 text-center">
                    <LoadingState label="Đang tải dự án..." />
                  </div>
                ) : projectsError && !projects.length ? (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 p-6 text-center space-y-3">
                    <p role="alert" className="text-sm text-rose-700">{projectsError}</p>
                    <button
                      type="button"
                      onClick={retryProjects}
                      className="min-h-10 rounded-lg border border-rose-300 bg-white px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      Thử lại
                    </button>
                  </div>
                ) : !activeProjects.length ? (
                  <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
                    Bạn chưa tham gia dự án nào. <button type="button" onClick={() => onNavigate('projects/new')} className="font-semibold text-blue-700 hover:underline">Tạo dự án đầu tiên</button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                    {activeProjects.slice(0, 3).map(project => (
                      <ProjectCard key={project.id} project={project} onSelect={() => onNavigate(`projects/${project.id}`)} />
                    ))}
                  </div>
                )}
              </div>

              {/* SECTION: Công việc gần đây & ưu tiên */}
              <div aria-busy={!tasksLoaded} className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900">Công việc gần đây & ưu tiên</h2>
                    <span className="text-[11px] font-semibold px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full border border-slate-200/60">
                      {tasksLoaded ? `${filteredTasks.length} việc` : 'Đang tải...'}
                    </span>
                  </div>

                  <div className="flex items-center bg-slate-100 p-0.5 rounded-lg text-xs font-semibold">
                    <button
                      onClick={() => setTaskFilter('all')}
                      className={`px-3 py-1 rounded-md transition cursor-pointer ${taskFilter === 'all' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-900'}`}
                    >
                      Tất cả
                    </button>
                    <button
                      onClick={() => setTaskFilter('mine')}
                      className={`px-3 py-1 rounded-md transition cursor-pointer ${taskFilter === 'mine' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-900'}`}
                    >
                      Của tôi
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-slate-100">
                  {!tasksLoaded ? (
                    <div className="py-6 text-center">
                      <LoadingState label="Đang tải công việc..." />
                    </div>
                  ) : tasksError && !tasks.length ? (
                    <div className="py-6 text-center space-y-3">
                      <p role="alert" className="text-sm text-rose-700">{tasksError}</p>
                      <button
                        type="button"
                        onClick={retryTasks}
                        className="min-h-10 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Thử lại
                      </button>
                    </div>
                  ) : !filteredTasks.length ? (
                    <p className="py-6 text-center text-sm text-slate-500">Chưa có công việc nào.</p>
                  ) : (
                    filteredTasks.map(task => {
                      const due = dueInfo(task, today, tomorrow);
                      const done = task.status === 'Hoàn thành';
                      const firstAssignee = task.assigneeList[0];
                      const isToggling = togglingTaskIds.includes(task.id);
                      return (
                        <div
                          key={task.id}
                          onClick={() => setOpenTaskId(task.id)}
                          className="py-3 sm:py-3.5 flex items-center justify-between gap-3 group cursor-pointer hover:bg-slate-50/60 -mx-2 px-2 rounded-lg transition"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <input
                              type="checkbox"
                              checked={done}
                              disabled={isToggling}
                              onClick={event => event.stopPropagation()}
                              onChange={() => toggleTask(task)}
                              aria-label={done ? 'Mở lại công việc' : 'Đánh dấu hoàn thành'}
                              className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 cursor-pointer accent-blue-600 shrink-0 disabled:cursor-not-allowed disabled:opacity-50"
                            />
                            <span className={`text-xs sm:text-sm font-medium transition truncate ${done ? 'line-through text-slate-400' : 'text-slate-800'}`}>
                              {task.title}
                            </span>
                            {isToggling && (
                              <span role="status" className="inline-flex shrink-0 items-center gap-1 text-[11px] text-slate-500">
                                <Spinner className="h-3 w-3" />
                                Đang lưu...
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-3 sm:gap-4 shrink-0 text-right">
                            <span className={`text-[11px] sm:text-xs font-semibold ${due.type === 'urgent' ? 'text-rose-600' : due.type === 'warning' ? 'text-amber-600' : 'text-slate-400'}`}>
                              {due.text}
                            </span>
                            <span className="hidden sm:inline max-w-28 truncate text-[11px] sm:text-xs text-slate-400">
                              {task.projectTitle}
                            </span>
                            <div
                              title={task.assignee || 'Chưa giao'}
                              className={`w-6 h-6 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 ${firstAssignee ? avatarColor(firstAssignee.id) : 'bg-slate-100 text-slate-400'}`}
                            >
                              {firstAssignee ? initials(firstAssignee.fullName) : '—'}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
                <button type="button" onClick={() => onNavigate('tasks')} className="mt-3 min-h-11 text-xs font-semibold text-slate-700 hover:underline">Xem tất cả công việc →</button>
              </div>
            </div>

            <div className="lg:col-span-4 flex flex-col gap-5">
              {/* Card 1: Tiến độ chung */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-slate-900">Tiến độ chung</h3>
                  <span className="text-base font-extrabold text-blue-600">{tasksLoaded ? `${overallProgress}%` : '—'}</span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden mb-3">
                  <div className="bg-blue-600 h-full rounded-full" style={{ width: `${tasksLoaded ? overallProgress : 0}%` }} />
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                  <span>{tasksLoaded ? `${doneCount} / ${tasks.length}` : '—'} công việc</span>
                  <span>{projectsLoaded ? activeProjects.length : '—'} dự án</span>
                </div>
              </div>

              {/* Card 2: Hạn sắp tới */}
              <div aria-busy={!tasksLoaded} className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs">
                <div className="flex items-center justify-between mb-3.5">
                  <h3 className="text-sm font-bold text-slate-900">Hạn sắp tới</h3>
                  <svg className="w-4 h-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                </div>

                <div className="flex flex-col divide-y divide-slate-100">
                  {!tasksLoaded ? (
                    <LoadingState label="Đang tải hạn sắp tới..." className="py-2 text-xs" />
                  ) : tasksError && !tasks.length ? (
                    <div className="py-2 space-y-2">
                      <p role="alert" className="text-xs text-rose-700">{tasksError}</p>
                      <button
                        type="button"
                        onClick={retryTasks}
                        className="rounded-md border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Thử lại
                      </button>
                    </div>
                  ) : !upcoming.length ? (
                    <p className="text-xs text-slate-500">Không có hạn chót nào sắp tới.</p>
                  ) : (
                    upcoming.map(task => (
                      <button type="button" key={task.id} onClick={() => setOpenTaskId(task.id)} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2 text-left">
                        <div className="min-w-0">
                          <h4 className="truncate text-xs font-semibold text-slate-900 leading-snug">{task.title}</h4>
                          <p className="truncate text-[11px] text-slate-400 mt-0.5">{task.projectTitle} • {task.priority}</p>
                        </div>
                        <span className="shrink-0 text-xs font-semibold text-blue-600">{dueInfo(task, today, tomorrow).text}</span>
                      </button>
                    ))
                  )}
                </div>
              </div>

              {/* Card 3: Hoạt động gần đây (từ thông báo) */}
              <div aria-busy={!notificationsLoaded} className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs">
                <div className="flex items-center justify-between mb-3.5">
                  <h3 className="text-sm font-bold text-slate-900">Hoạt động gần đây</h3>
                  <button type="button" onClick={() => onNavigate('notifications')} className="text-[11px] font-medium text-slate-400 hover:underline">Xem tất cả</button>
                </div>

                <div className="flex flex-col gap-3">
                  {!notificationsLoaded ? (
                    <LoadingState label="Đang tải hoạt động..." className="py-2 text-xs" />
                  ) : notificationsError && !notifications.length ? (
                    <div className="py-2 space-y-2">
                      <p role="alert" className="text-xs text-rose-700">{notificationsError}</p>
                      <button
                        type="button"
                        onClick={retryNotifications}
                        className="rounded-md border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Thử lại
                      </button>
                    </div>
                  ) : !notifications.length ? (
                    <p className="text-xs text-slate-500">Chưa có hoạt động nào.</p>
                  ) : (
                    notifications.slice(0, 4).map(notification => (
                      <div key={notification.id} className="flex items-start gap-2.5">
                        <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${notification.read ? 'bg-slate-300' : 'bg-blue-600'}`} />
                        <div className="text-xs leading-relaxed min-w-0">
                          <p className="text-slate-700">{notification.title}</p>
                          <span className="text-[10px] text-slate-400 block mt-0.5">{notification.time}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
            </>
          )}
        </main>
      </div>

      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true" aria-label="Thông tin người dùng" onClick={() => setSelectedUser(null)}>
          <div className="w-full max-w-md rounded-xl bg-white p-5" onClick={event => event.stopPropagation()}>
            <div className="flex items-center gap-3">
              <div className={`flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full text-sm font-bold ${avatarColor(selectedUser.id)}`}>
                {selectedUser.avatarUrl ? <img src={selectedUser.avatarUrl} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" /> : initials(selectedUser.fullName)}
              </div>
              <div className="min-w-0">
                <p className="truncate font-semibold text-slate-900">{selectedUser.fullName}{selectedUser.id === me.id && <span className="font-normal text-slate-400"> (bạn)</span>}</p>
                <a href={`mailto:${selectedUser.email}`} className="truncate text-sm text-blue-700 hover:underline">{selectedUser.email}</a>
              </div>
            </div>
            <div className="mt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Dự án chung</p>
              <ul className="mt-2 space-y-1">
                {projects.filter(project => project.memberList.some(member => member.id === selectedUser.id)).map(project => (
                  <li key={project.id}>
                    <button type="button" onClick={() => { setSelectedUser(null); onNavigate(`projects/${project.id}`); }} className="text-sm text-slate-700 hover:underline">
                      {project.title} <span className="text-xs text-slate-400">· {project.memberList.find(member => member.id === selectedUser.id)?.roleLabel}</span>
                    </button>
                  </li>
                ))}
                {!projects.some(project => project.memberList.some(member => member.id === selectedUser.id)) && <li className="text-sm text-slate-500">Chưa cùng tham gia dự án nào.</li>}
              </ul>
            </div>
            <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4">
              {isAdmin && <button type="button" onClick={() => { setSelectedUser(null); onNavigate('users'); }} className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold">Quản trị tài khoản</button>}
              <button type="button" onClick={() => { setTaskAssigneePreset(selectedUser.id); setSelectedUser(null); onNavigate('tasks'); }} className="min-h-11 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white">Xem công việc được giao</button>
              <button type="button" onClick={() => setSelectedUser(null)} className="min-h-11 rounded-lg border px-4 text-sm">Đóng</button>
            </div>
          </div>
        </div>
      )}
      {openTaskId && <TaskDetailModal taskId={openTaskId} onClose={() => setOpenTaskId(null)} onChanged={refreshAll} />}
    </div>
  );
}
