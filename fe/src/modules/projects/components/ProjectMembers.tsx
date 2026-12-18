import { useState } from 'react';
import { errorMessage, projectsApi } from '../../../shared/api';
import { LoadingState, Spinner } from '../../../shared/components/LoadingIndicator';
import { UserSearch } from '../../../shared/components/UserSearch';
import { PROJECT_ROLES, type ProjectMember, type ProjectRole } from '../projects';

interface ProjectMembersProps {
  projectId: string;
  members: ProjectMember[];
  currentUserId: string;
  canManage: boolean;
  onChanged: (message: string) => void;
}

export function ProjectMembers({ projectId, members, currentUserId, canManage, onChanged }: ProjectMembersProps) {
  const [role, setRole] = useState<ProjectRole>('member');
  const [error, setError] = useState('');
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const busy = pendingKey !== null;

  const run = async (actionKey: string, action: () => Promise<unknown>, message: string) => {
    if (busy) return;
    setPendingKey(actionKey);
    setError('');
    try {
      await action();
      onChanged(message);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPendingKey(null);
    }
  };

  return (
    <section aria-labelledby="project-members-title" aria-busy={busy} className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id="project-members-title" className="text-base font-semibold text-slate-950">Thành viên ({members.length})</h2>
        {busy && (
          <LoadingState
            label={pendingKey === 'add' ? 'Đang thêm thành viên...' : pendingKey?.startsWith('role:') ? 'Đang cập nhật vai trò...' : 'Đang xử lý...'}
            className="text-xs"
          />
        )}
      </div>
      {error && <p role="alert" className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

      {canManage && (
        <div className="mb-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_150px]">
          <UserSearch
            projectId={projectId}
            excludeIds={members.map(member => member.id)}
            placeholder="Thêm thành viên theo email hoặc tên..."
            disabled={busy}
            onSelect={user => run('add', () => projectsApi.addMember(projectId, user.id, role), `Đã thêm ${user.fullName} vào dự án.`)}
          />
          <select value={role} disabled={busy} onChange={event => setRole(event.target.value as ProjectRole)} aria-label="Vai trò khi thêm" className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm disabled:opacity-50">
            {PROJECT_ROLES.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </div>
      )}

      <ul className="divide-y divide-slate-100">
        {members.map(member => {
          const isRemoving = pendingKey === `remove:${member.id}`;
          return (
            <li key={member.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-900">{member.fullName}{member.id === currentUserId && <span className="text-slate-400"> (bạn)</span>}</p>
                <p className="truncate text-xs text-slate-500">{member.email}</p>
              </div>
              <div className="flex items-center gap-2">
                {canManage && member.role !== 'owner' ? (
                  <select
                    value={member.role}
                    disabled={busy}
                    aria-busy={pendingKey === `role:${member.id}` || undefined}
                    onChange={event => run(`role:${member.id}`, () => projectsApi.updateMember(projectId, member.id, event.target.value as ProjectRole), 'Đã đổi vai trò thành viên.')}
                    aria-label={`Vai trò của ${member.fullName}`}
                    className="min-h-9 rounded-lg border border-slate-300 px-2 text-xs disabled:opacity-60"
                  >
                    {PROJECT_ROLES.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
                  </select>
                ) : (
                  <span className="rounded bg-slate-100 px-2 py-1 text-xs text-slate-700">{member.roleLabel}</span>
                )}
                {member.role !== 'owner' && (canManage || member.id === currentUserId) && (
                  <button
                    type="button"
                    disabled={busy}
                    aria-busy={isRemoving || undefined}
                    onClick={() => {
                      const self = member.id === currentUserId;
                      if (window.confirm(self ? 'Rời khỏi dự án này?' : `Xóa ${member.fullName} khỏi dự án?`)) {
                        run(`remove:${member.id}`, () => projectsApi.removeMember(projectId, member.id), self ? 'Bạn đã rời dự án.' : 'Đã xóa thành viên.');
                      }
                    }}
                    className="min-h-9 rounded-lg border border-rose-200 px-2 text-xs font-semibold text-rose-700 disabled:opacity-50"
                  >
                    {isRemoving ? (
                      <span role="status" className="inline-flex items-center gap-1">
                        <Spinner className="h-3 w-3" />
                        {member.id === currentUserId ? 'Đang rời...' : 'Đang xóa...'}
                      </span>
                    ) : (
                      member.id === currentUserId ? 'Rời dự án' : 'Xóa'
                    )}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
