import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { UserSummary } from '../../modules/projects/projects';
import { errorMessage, searchApi, type SearchResults } from '../api';
import { LoadingState } from './LoadingIndicator';

interface GlobalSearchProps {
  onOpenProject: (projectId: string) => void;
  onOpenTask: (taskId: string) => void;
  onOpenUser: (user: UserSummary) => void;
}

type Item =
  | { kind: 'project'; id: string; title: string; subtitle: string }
  | { kind: 'task'; id: string; title: string; subtitle: string }
  | { kind: 'user'; id: string; title: string; subtitle: string; user: UserSummary };

const EMPTY: SearchResults = { projects: [], tasks: [], users: [] };
const GROUPS: { kind: Item['kind']; label: string }[] = [
  { kind: 'project', label: 'Dự án' },
  { kind: 'task', label: 'Công việc' },
  { kind: 'user', label: 'Người dùng' },
];

/** Thanh tìm kiếm trên header: dự án, công việc, người dùng (tên / email). Phím tắt Ctrl/⌘ + K. */
export function GlobalSearch({ onOpenProject, onOpenTask, onOpenUser }: GlobalSearchProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResults>(EMPTY);
  const [loadedTerm, setLoadedTerm] = useState('');
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const term = query.trim();
  const isSearching = term.length >= 2 && loadedTerm !== term;

  // Ctrl/⌘ + K để focus
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    const onClick = (event: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, []);

  useEffect(() => {
    if (term.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      searchApi.all(term)
        .then(data => {
          if (!cancelled) {
            setResults(data);
            setError('');
            setActive(0);
            setLoadedTerm(term);
          }
        })
        .catch(err => {
          if (!cancelled) {
            setError(errorMessage(err));
            setLoadedTerm(term);
          }
        });
    }, 250);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [term]);

  const items: Item[] = term.length < 2 || isSearching || error ? [] : [
    ...results.projects.map(p => ({ kind: 'project' as const, id: p.id, title: p.title, subtitle: p.archived ? 'Đã lưu trữ' : p.description || 'Dự án' })),
    ...results.tasks.map(t => ({ kind: 'task' as const, id: t.id, title: t.title, subtitle: `${t.projectTitle} · ${t.status}` })),
    ...results.users.map(u => ({ kind: 'user' as const, id: u.id, title: u.fullName, subtitle: u.email, user: u })),
  ];

  const select = (item: Item) => {
    setOpen(false);
    setQuery('');
    setLoadedTerm('');
    setError('');
    setResults(EMPTY);
    inputRef.current?.blur();
    if (item.kind === 'project') onOpenProject(item.id);
    else if (item.kind === 'task') onOpenTask(item.id);
    else onOpenUser(item.user);
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') { setOpen(false); inputRef.current?.blur(); return; }
    if (!items.length) return;
    if (event.key === 'ArrowDown') { event.preventDefault(); setActive(i => (i + 1) % items.length); }
    if (event.key === 'ArrowUp') { event.preventDefault(); setActive(i => (i - 1 + items.length) % items.length); }
    if (event.key === 'Enter') { event.preventDefault(); select(items[Math.min(active, items.length - 1)]); }
  };

  return (
    <div ref={boxRef} className="relative w-full">
      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
      </div>
      <input
        ref={inputRef}
        type="search"
        value={query}
        onChange={event => {
          const next = event.target.value;
          setQuery(next);
          if (next.trim() !== term) {
            setLoadedTerm('');
            setError('');
            setResults(EMPTY);
          }
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder="Tìm kiếm dự án, công việc, thành viên..."
        aria-label="Tìm kiếm"
        aria-expanded={open && term.length >= 2}
        className="w-full pl-9 pr-12 py-1.5 bg-slate-100 hover:bg-slate-100/80 focus:bg-white text-xs sm:text-sm text-slate-800 placeholder-slate-400 rounded-lg border border-slate-200 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition"
      />
      <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none">
        <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-white border border-slate-200 rounded">
          Ctrl K
        </kbd>
      </div>

      {open && term.length >= 2 && (
        <div
          aria-busy={isSearching}
          className="absolute left-0 right-0 mt-2 max-h-[70vh] overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg z-50"
        >
          {isSearching ? (
            <div className="p-4">
              <LoadingState label="Đang tìm..." className="text-xs" />
            </div>
          ) : error ? (
            <p role="alert" className="p-4 text-xs text-rose-700">{error}</p>
          ) : !items.length ? (
            <p className="p-4 text-xs text-slate-500">Không tìm thấy kết quả cho “{term}”.</p>
          ) : GROUPS.map(group => {
            const groupItems = items.filter(item => item.kind === group.kind);
            if (!groupItems.length) return null;
            return (
              <div key={group.kind} className="py-1">
                <p className="px-3 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{group.label}</p>
                {groupItems.map(item => {
                  const index = items.indexOf(item);
                  return (
                    <button
                      key={`${item.kind}-${item.id}`}
                      type="button"
                      onMouseEnter={() => setActive(index)}
                      onClick={() => select(item)}
                      className={`block w-full px-3 py-2 text-left ${index === active ? 'bg-slate-100' : 'hover:bg-slate-50'}`}
                    >
                      <span className="block truncate text-sm font-medium text-slate-900">{item.title}</span>
                      <span className="block truncate text-xs text-slate-500">{item.subtitle}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
