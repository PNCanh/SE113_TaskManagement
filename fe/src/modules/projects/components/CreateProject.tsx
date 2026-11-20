import { useState, type FormEvent } from 'react';
import { TEAM_MEMBERS, type ProjectInput } from '../projects';

interface CreateProjectProps {
  onCancel: () => void;
  onCreate: (input: ProjectInput) => void;
}

const FIELD_CLASS = 'mt-1.5 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-100';

export function CreateProject({ onCancel, onCreate }: CreateProjectProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [owner, setOwner] = useState<string>(TEAM_MEMBERS[0]);
  const [members, setMembers] = useState<string[]>([...TEAM_MEMBERS]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      onCreate({ title, description, owner, members, startDate, endDate });
    } catch {
      setError('Vui lòng nhập đầy đủ và đúng thông tin dự án.');
    }
  };

  return (
    <section className="mx-auto w-full max-w-3xl" aria-labelledby="create-project-title">
      <button
        type="button"
        onClick={onCancel}
        className="mb-4 min-h-11 rounded-md pr-2 text-sm font-medium text-slate-600 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950"
      >
        ← Tất cả dự án
      </button>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-5 sm:px-7">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Dự án mới</p>
          <h1 id="create-project-title" className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Tạo dự án</h1>
          <p className="mt-1 text-sm text-slate-500">Thiết lập thông tin cơ bản. Bạn có thể thêm công việc sau khi tạo.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-5 sm:p-7">
          {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">{error}</p>}

          <div>
            <label htmlFor="project-title" className="text-sm font-medium text-slate-800">Tên dự án</label>
            <input id="project-title" value={title} onChange={event => setTitle(event.target.value)} className={FIELD_CLASS} placeholder="Ví dụ: Website công ty" autoComplete="off" required />
          </div>

          <div>
            <label htmlFor="project-description" className="text-sm font-medium text-slate-800">Mô tả</label>
            <textarea id="project-description" value={description} onChange={event => setDescription(event.target.value)} className={`${FIELD_CLASS} min-h-28 resize-y`} placeholder="Mục tiêu và phạm vi chính của dự án" required />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label>Chủ sở hữu<select value={owner} onChange={event => setOwner(event.target.value)} className={FIELD_CLASS}>{TEAM_MEMBERS.map(member => <option key={member}>{member}</option>)}</select></label>
            <fieldset><legend>Thành viên</legend>{TEAM_MEMBERS.map(member => <label key={member} className="mr-3 inline-flex gap-1 text-sm"><input type="checkbox" checked={members.includes(member)} onChange={event => setMembers(current => event.target.checked ? [...current, member] : current.filter(item => item !== member))} />{member}</label>)}</fieldset>
            <label>Ngày bắt đầu<input type="date" value={startDate} onChange={event => setStartDate(event.target.value)} className={FIELD_CLASS} /></label>
            <label>Ngày kết thúc<input type="date" value={endDate} min={startDate} onChange={event => setEndDate(event.target.value)} className={FIELD_CLASS} /></label>
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:justify-end">
            <button type="button" onClick={onCancel} className="min-h-11 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950">Hủy</button>
            <button type="submit" className="min-h-11 rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950">Tạo dự án</button>
          </div>
        </form>
      </div>
    </section>
  );
}
