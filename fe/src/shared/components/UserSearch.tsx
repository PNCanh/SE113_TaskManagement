import { useEffect, useState } from 'react';
import type { UserSummary } from '../../modules/projects/projects';
import { errorMessage, usersApi } from '../api';
import { LoadingState } from './LoadingIndicator';

interface UserSearchProps {
  onSelect: (user: UserSummary) => void;
  /** Loại các user đã chọn / đã là thành viên. */
  excludeIds?: string[];
  projectId?: string;
  placeholder?: string;
  disabled?: boolean;
}

/** Tìm tài khoản theo email hoặc tên (tối thiểu 2 ký tự). */
export function UserSearch({
  onSelect,
  excludeIds = [],
  projectId,
  placeholder = 'Tìm theo email hoặc tên...',
  disabled = false,
}: UserSearchProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<UserSummary[]>([]);
  const [error, setError] = useState('');
  const [loadedKey, setLoadedKey] = useState('');
  const term = query.trim();
  const searchKey = `${projectId ?? ''}\0${term}`;
  const isSearching = !disabled && term.length >= 2 && loadedKey !== searchKey;

  useEffect(() => {
    if (disabled || term.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      usersApi.search(term, projectId)
        .then(users => {
          if (!cancelled) {
            setResults(users);
            setError('');
            setLoadedKey(searchKey);
          }
        })
        .catch(err => {
          if (!cancelled) {
            setError(errorMessage(err));
            setLoadedKey(searchKey);
          }
        });
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [disabled, term, projectId, searchKey]);

  const visible = term.length < 2 ? [] : results.filter(user => !excludeIds.includes(user.id));

  return (
    <div className="relative">
      <input
        value={query}
        disabled={disabled}
        onChange={event => {
          const next = event.target.value;
          setQuery(next);
          if (next.trim() !== term) {
            setLoadedKey('');
            setError('');
            setResults([]);
          }
        }}
        placeholder={placeholder}
        aria-label="Tìm người dùng"
        className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
      />
      {!disabled && term.length >= 2 && (
        <div
          aria-busy={isSearching}
          className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg"
        >
          {isSearching ? (
            <div className="p-3">
              <LoadingState label="Đang tìm..." className="text-xs" />
            </div>
          ) : error ? (
            <p role="alert" className="p-3 text-xs text-rose-700">{error}</p>
          ) : !visible.length ? (
            <p className="p-3 text-xs text-slate-500">Không tìm thấy tài khoản phù hợp.</p>
          ) : visible.map(user => (
            <button
              key={user.id}
              type="button"
              onClick={() => { onSelect(user); setQuery(''); setLoadedKey(''); setError(''); setResults([]); }}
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
