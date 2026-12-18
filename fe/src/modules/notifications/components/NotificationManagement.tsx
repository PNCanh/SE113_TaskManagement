import type { AppNotification } from '../../../shared/api';
import { LoadingState, Spinner } from '../../../shared/components/LoadingIndicator';

export type { AppNotification };

interface NotificationManagementProps {
  notifications: AppNotification[];
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  markingAllRead?: boolean;
  markingReadIds?: string[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onOpenProject: (projectId: string) => void;
}

const TYPE_LABELS: Record<string, string> = {
  task_assigned: 'Được giao việc',
  task_unassigned: 'Bỏ giao việc',
  task_updated: 'Cập nhật',
  task_status_changed: 'Đổi trạng thái',
  task_deleted: 'Đã xóa',
  task_due_soon: 'Sắp đến hạn',
  task_overdue: 'Trễ hạn',
};

const TYPE_STYLES: Record<string, string> = {
  task_due_soon: 'bg-amber-50 text-amber-800',
  task_overdue: 'bg-rose-50 text-rose-700',
};

export function NotificationManagement({
  notifications,
  loading = false,
  error = '',
  onRetry,
  markingAllRead = false,
  markingReadIds = [],
  onMarkRead,
  onMarkAllRead,
  onOpenProject,
}: NotificationManagementProps) {
  const unreadCount = notifications.filter(notification => !notification.read).length;
  return (
    <section aria-labelledby="notification-title" className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 id="notification-title" className="text-2xl font-semibold tracking-tight text-slate-950">Thông báo</h1>
          <p className="mt-1 text-sm text-slate-500">Theo dõi thay đổi về công việc, việc sắp đến hạn và trễ hạn.</p>
        </div>
        <button
          type="button"
          onClick={onMarkAllRead}
          disabled={unreadCount === 0 || markingAllRead || markingReadIds.length > 0 || loading}
          aria-busy={markingAllRead || undefined}
          className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 disabled:opacity-50"
        >
          {markingAllRead ? (
            <span role="status" className="inline-flex items-center gap-2">
              <Spinner className="h-3.5 w-3.5" />
              Đang cập nhật...
            </span>
          ) : (
            'Đánh dấu tất cả đã đọc'
          )}
        </button>
      </div>
      <div aria-busy={loading || markingAllRead} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading && !notifications.length ? (
          <div className="p-10 text-center">
            <LoadingState label="Đang tải thông báo..." />
          </div>
        ) : error && !notifications.length ? (
          <div className="p-10 text-center space-y-3">
            <p role="alert" className="text-sm text-rose-700">{error}</p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="min-h-10 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Thử lại
              </button>
            )}
          </div>
        ) : !notifications.length ? (
          <p className="p-10 text-center text-sm text-slate-500">Chưa có thông báo nào.</p>
        ) : (
          notifications.map(notification => {
            const isMarking = markingReadIds.includes(notification.id);
            return (
              <button
                key={notification.id}
                type="button"
                disabled={isMarking || markingAllRead}
                aria-busy={isMarking || undefined}
                onClick={() => {
                  if (!notification.read) onMarkRead(notification.id);
                  if (notification.projectId) onOpenProject(notification.projectId);
                }}
                className={`block w-full border-b border-slate-100 p-4 text-left transition last:border-0 hover:bg-slate-50 disabled:opacity-70 ${notification.read ? 'bg-white' : 'bg-blue-50/60'}`}
              >
                <div className="flex items-start gap-3">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${notification.read ? 'bg-slate-300' : 'bg-blue-600'}`} />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {notification.title}{' '}
                      <span className={`ml-1 rounded px-1.5 py-0.5 text-[10px] font-medium ${TYPE_STYLES[notification.type] ?? 'bg-slate-100 text-slate-600'}`}>
                        {TYPE_LABELS[notification.type] ?? notification.type}
                      </span>
                    </p>
                    {notification.body && <p className="mt-1 text-sm text-slate-600">{notification.body}</p>}
                    <p className="mt-2 text-xs text-slate-400">
                      {notification.time} ·{' '}
                      {isMarking ? (
                        <span role="status" className="inline-flex items-center gap-1 text-blue-600">
                          <Spinner className="h-3 w-3" />
                          Đang đánh dấu đã đọc...
                        </span>
                      ) : (
                        notification.read ? 'Đã đọc' : 'Chưa đọc'
                      )}
                    </p>
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
