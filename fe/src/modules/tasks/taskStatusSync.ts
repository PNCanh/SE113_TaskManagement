import { tasksApi } from '../../shared/api';
import { createSyncQueue, type SyncSnapshot } from '../../shared/sync/syncQueue';
import type { ProjectTask, TaskStatus } from '../projects/projects';

/**
 * Hàng đợi đổi trạng thái công việc, dùng chung cho bảng Kanban và danh sách công việc.
 * Ở cấp module nên thay đổi đang chờ vẫn được gửi khi người dùng chuyển màn hình.
 */
export const taskStatusSync = createSyncQueue<TaskStatus>({
  send: (taskId, status) => tasksApi.update(taskId, { status }),
  debounceMs: 800,
});

/** Phủ trạng thái người dùng vừa chọn (chưa được server xác nhận) lên dữ liệu server. */
export function withPendingStatus<T extends Pick<ProjectTask, 'id' | 'status'>>(tasks: T[], pending: SyncSnapshot<TaskStatus>): T[] {
  if (!pending.size) return tasks;
  return tasks.map(task => {
    const item = pending.get(task.id);
    return item && item.value !== task.status ? { ...task, status: item.value } : task;
  });
}
