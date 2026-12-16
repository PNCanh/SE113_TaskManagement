import type { Project } from '../projects';

interface ProjectCardProps {
  project: Project;
  onSelect: () => void;
}

export function ProjectCard({ project, onSelect }: ProjectCardProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="bg-white border border-slate-200 rounded-lg p-4 flex min-h-40 w-full flex-col justify-between text-left hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950 transition-colors"
      aria-label={`Mở dự án ${project.title}`}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-950 leading-snug">{project.title}</h3>
          {project.archived && <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">Lưu trữ</span>}
        </div>
        <p className="text-xs text-slate-500 mt-1.5 line-clamp-2">{project.description || 'Chưa có mô tả.'}</p>
        <p className="mt-2 text-[11px] text-slate-400">{project.memberList.length} thành viên</p>
      </div>
      <div className="mt-5">
        <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
          <span>{project.tasksCount}</span>
          <span className="font-semibold tabular-nums text-slate-900">{project.progress}%</span>
        </div>
        <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
          <div className="bg-blue-700 h-full rounded-full transition-[width]" style={{ width: `${project.progress}%` }} />
        </div>
      </div>
    </button>
  );
}
