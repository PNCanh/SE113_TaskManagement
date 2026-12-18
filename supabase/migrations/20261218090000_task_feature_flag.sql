-- Gắn feature flag vào công việc.
-- Một công việc có tối đa một feature flag, và flag phải thuộc cùng dự án với công việc
-- (ràng buộc bằng khóa ngoại kép (feature_flag_id, project_id)).
-- Xóa flag qua API là xóa mềm (deleted_at): flag ẩn khỏi danh sách nhưng công việc
-- vẫn giữ liên kết để hiển thị tag flag đã xóa. Công việc không bao giờ bị xóa theo flag.
-- Tắt flag không ảnh hưởng công việc đã gắn; việc chặn chọn flag đang tắt / đã xóa khi
-- tạo công việc mới được kiểm tra ở API.

alter table public.project_feature_flags
  add column deleted_at timestamptz,
  add column deleted_by uuid references public.profiles (id) on delete set null;

alter table public.project_feature_flags
  add constraint project_feature_flags_id_project_key unique (id, project_id);

alter table public.tasks
  add column feature_flag_id uuid;

-- Chỉ khi flag bị xóa cứng (vd: xóa cả dự án) thì gỡ liên kết, không xóa công việc.
alter table public.tasks
  add constraint tasks_feature_flag_fkey
    foreign key (feature_flag_id, project_id)
    references public.project_feature_flags (id, project_id)
    on delete set null (feature_flag_id);

create index tasks_feature_flag_idx on public.tasks (feature_flag_id) where feature_flag_id is not null;
