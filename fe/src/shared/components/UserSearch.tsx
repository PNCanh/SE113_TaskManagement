import { useEffect, useState } from 'react';
import type { UserSummary } from '../../modules/projects/projects';
import { errorMessage, usersApi } from '../api';

interface UserSearchProps {
  onSelect: (user: UserSummary) => void;
  /** Loại các user đã chọn / đã là thành viên. */
  excludeIds?: string[];
  projectId?: string;
  placeholder?: string;
}

/** Tìm tài khoản theo email hoặc tên (tối thiểu 2 ký tự). */
export function UserSearch({ onSelect, excludeIds = [], projectId, placeholder = 'Tìm theo email hoặc tên...' }: UserSearchProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<UserSummary[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      usersApi.search(term, projectId)
        .then(users => { if (!cancelled) { setResults(users); setError(''); } })
        .catch(err => { if (!cancelled) setError(errorMessage(err)); })
        .finally(() => { if (!cancelled) setLoading(false); });
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [query, projectId]);

  const visible = query.trim().length < 2 ? [] : results.filter(user => !excludeIds.includes(user.id));

  return (
    <div className="relative">
      <input
        value={query}
        onChange={event => setQuery(event.target.value)}
        placeholder={placeholder}
        aria-label="Tìm người dùng"
        className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
      />
      {query.trim().length >= 2 && (
        <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
          {error ? <p className="p-3 text-xs text-rose-700">{error}</p>
            : loading && !visible.length ? <p className="p-3 text-xs text-slate-500">Đang tìm...</p>
            : !visible.length ? <p className="p-3 text-xs text-slate-500">Không tìm thấy tài khoản phù hợp.</p>
            : visible.map(user => (
              <button
                key={user.id}
                type="button"
                onClick={() => { onSelect(user); setQuery(''); setResults([]); }}
                className="block w-full px-3 py-2 text-left hover:bg-slate-50"
              >
                <span className="block text-sm font-medium text-slate-900">{user.fullName}</span>
                <span className="block text-xs text-slate-500">{user.email}</span>
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
