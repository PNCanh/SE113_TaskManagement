import { useMemo, useState, type FormEvent } from 'react';

interface UserAccount { id: string; fullName: string; email: string; role: 'User' | 'Admin'; status: 'Hoạt động' | 'Đã khóa'; }

const INITIAL_USERS: UserAccount[] = [
  { id: 'u1', fullName: 'Linh Nguyễn', email: 'linh.nguyen@alphacorp.vn', role: 'Admin', status: 'Hoạt động' },
  { id: 'u2', fullName: 'Minh Tuấn', email: 'minh.tuan@alphacorp.vn', role: 'User', status: 'Hoạt động' },
  { id: 'u3', fullName: 'Phương Anh', email: 'phuong.anh@alphacorp.vn', role: 'User', status: 'Hoạt động' },
  { id: 'u4', fullName: 'Văn Minh', email: 'van.minh@alphacorp.vn', role: 'User', status: 'Đã khóa' },
];

export function UserManagement() {
  const [users, setUsers] = useState(INITIAL_USERS);
  const [query, setQuery] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserAccount['role']>('User');
  const [selected, setSelected] = useState<UserAccount | null>(null);
  const filteredUsers = useMemo(() => users.filter(user => `${user.fullName} ${user.email}`.toLowerCase().includes(query.toLowerCase())), [users, query]);

  const createUser = (event: FormEvent) => {
    event.preventDefault();
    setUsers(current => [...current, { id: `u-${Date.now()}`, fullName: fullName.trim(), email: email.trim(), role, status: 'Hoạt động' }]);
    setFullName(''); setEmail(''); setShowCreate(false);
  };

  return <section aria-labelledby="user-management-title" className="space-y-5">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Chỉ dành cho Admin</p><h1 id="user-management-title" className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Quản trị người dùng</h1><p className="mt-1 text-sm text-slate-500">Tìm kiếm, xem chi tiết, thêm và kiểm soát trạng thái tài khoản.</p></div><button type="button" onClick={() => setShowCreate(true)} className="min-h-11 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white">+ Thêm tài khoản</button></div>
    {showCreate && <form onSubmit={createUser} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-[1fr_1fr_140px_auto]"><input value={fullName} onChange={event => setFullName(event.target.value)} placeholder="Họ và tên" className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm" required /><input type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="Email" className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm" required /><select value={role} onChange={event => setRole(event.target.value as UserAccount['role'])} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm"><option>User</option><option>Admin</option></select><div className="flex gap-2"><button type="button" onClick={() => setShowCreate(false)} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm">Hủy</button><button className="min-h-11 rounded-lg bg-slate-950 px-3 text-sm font-semibold text-white">Tạo</button></div></form>}
    <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Tìm theo tên hoặc email..." aria-label="Tìm người dùng" className="min-h-11 w-full max-w-md rounded-lg border border-slate-300 bg-white px-3 text-sm" />
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white"><div className="divide-y divide-slate-100">{filteredUsers.map(user => <article key={user.id} className="grid gap-3 p-4 md:grid-cols-[minmax(0,1fr)_100px_100px_auto] md:items-center"><button type="button" onClick={() => setSelected(user)} className="text-left"><p className="text-sm font-semibold text-slate-900">{user.fullName}</p><p className="text-xs text-slate-500">{user.email}</p></button><span className="text-xs text-slate-600">{user.role}</span><span className={`text-xs font-medium ${user.status === 'Đã khóa' ? 'text-rose-700' : 'text-emerald-700'}`}>{user.status}</span><button type="button" onClick={() => setUsers(current => current.map(item => item.id === user.id ? { ...item, status: item.status === 'Hoạt động' ? 'Đã khóa' : 'Hoạt động' } : item))} className="min-h-11 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700">{user.status === 'Hoạt động' ? 'Khóa tài khoản' : 'Mở khóa'}</button></article>)}</div></div>
    {selected && <div className="rounded-xl border border-blue-200 bg-blue-50 p-4"><div className="flex justify-between"><div><h2 className="font-semibold text-slate-900">Chi tiết tài khoản</h2><p className="mt-2 text-sm text-slate-700">{selected.fullName} · {selected.email}</p><p className="mt-1 text-sm text-slate-600">Vai trò: {selected.role} · Trạng thái: {selected.status}</p></div><button type="button" onClick={() => setSelected(null)} className="h-11 px-3 text-sm font-semibold">Đóng</button></div></div>}
  </section>;
}
