import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage, projectsApi } from '../../shared/api';
import type { ProjectDetailData } from './projects';

/**
 * Tải chi tiết một dự án (kèm danh sách công việc).
 * Dùng chung cho trang chi tiết dự án và bảng Kanban.
 */
export function useProjectDetail(projectId: string | null) {
  const [project, setProject] = useState<ProjectDetailData | null>(null);
  const [loadedProjectId, setLoadedProjectId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState('');
  const requestIdRef = useRef(0);

  const load = useCallback(() => {
    if (!projectId) return Promise.resolve();
    const reqId = ++requestIdRef.current;
    return projectsApi.get(projectId)
      .then(data => {
        if (requestIdRef.current !== reqId) return;
        setProject(data);
        setLoadError('');
        setLoadedProjectId(projectId);
      })
      .catch(err => {
        if (requestIdRef.current !== reqId) return;
        setLoadError(errorMessage(err));
        setLoadedProjectId(projectId);
      });
  }, [projectId]);

  useEffect(() => {
    load();
    return () => { requestIdRef.current += 1; };
  }, [load]);

  /** Tải lại từ đầu (hiện trạng thái đang tải) sau khi gặp lỗi. */
  const retry = useCallback(() => {
    setLoadedProjectId(null);
    setLoadError('');
    return load();
  }, [load]);

  const clearError = useCallback(() => setLoadError(''), []);

  return {
    project,
    /** Cập nhật cục bộ (vd. cập nhật lạc quan khi kéo thả). */
    setProject,
    isCurrentProject: project?.id === projectId,
    isLoading: loadedProjectId !== projectId,
    loadError,
    clearError,
    load,
    retry,
  };
}
