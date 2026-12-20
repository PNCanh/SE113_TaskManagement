-- =============================================================================
-- Task Management: reset schema (file migration duy nhất, đầy đủ toàn bộ schema)
--
-- CẢNH BÁO: migration này XÓA TOÀN BỘ table / view / function / enum hiện có
-- trong schema `public` (trừ đối tượng thuộc extension) rồi tạo lại từ đầu.
-- Mọi dữ liệu trong public sẽ mất. Tài khoản trong auth.users được giữ nguyên
-- và được backfill lại vào public.profiles ở cuối file.
--
-- Chạy: dán toàn bộ file vào Supabase Dashboard > SQL Editor > Run
--       hoặc `supabase db push` nếu project đã link với Supabase CLI.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0. Dọn dẹp schema cũ
-- -----------------------------------------------------------------------------
do $$
declare
  r record;
begin
  -- Trigger trên auth.users gọi function của app (vd. handle_new_user cũ)
  for r in
    select t.tgname
    from pg_trigger t
    join pg_proc p on p.oid = t.tgfoid
    join pg_namespace n on n.oid = p.pronamespace
    where t.tgrelid = 'auth.users'::regclass
      and not t.tgisinternal
      and n.nspname in ('public', 'app_private')
  loop
    execute format('drop trigger if exists %I on auth.users', r.tgname);
  end loop;

  for r in select matviewname from pg_matviews where schemaname = 'public' loop
    execute format('drop materialized view if exists public.%I cascade', r.matviewname);
  end loop;

  for r in
    select c.relname as viewname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'v'
      and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e')
  loop
    execute format('drop view if exists public.%I cascade', r.viewname);
  end loop;

  for r in
    select c.relname as tablename
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p')
      and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e')
  loop
    execute format('drop table if exists public.%I cascade', r.tablename);
  end loop;

  for r in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind in ('f', 'p')
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
  loop
    execute format('drop routine if exists %s cascade', r.sig);
  end loop;

  for r in
    select t.typname
    from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'public' and t.typtype in ('e', 'd')
      and not exists (select 1 from pg_depend d where d.objid = t.oid and d.deptype = 'e')
  loop
    execute format('drop type if exists public.%I cascade', r.typname);
  end loop;
end
$$;

drop schema if exists app_private cascade;
create schema app_private;

-- -----------------------------------------------------------------------------
-- 1. Enum
-- -----------------------------------------------------------------------------
create type public.system_role as enum ('user', 'admin');
create type public.account_status as enum ('active', 'banned', 'deleted');
create type public.project_role as enum ('owner', 'admin', 'member', 'viewer');
create type public.task_status as enum ('todo', 'in_progress', 'blocked', 'done');
create type public.task_priority as enum ('low', 'medium', 'high', 'urgent');
create type public.notification_type as enum (
  'task_assigned', 'task_unassigned', 'task_updated', 'task_status_changed',
  'task_deleted', 'task_due_soon', 'task_overdue'
);

-- -----------------------------------------------------------------------------
-- 2. Table
-- -----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '',
  avatar_url text,
  notify_email boolean not null default true,
  notify_in_app boolean not null default true,
  system_role public.system_role not null default 'user',
  account_status public.account_status not null default 'active',
  status_reason text,
  banned_at timestamptz,
  deleted_at timestamptz,
  auth_provider text not null default 'email',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index profiles_email_key on public.profiles (lower(email));
create index profiles_full_name_idx on public.profiles (lower(full_name));

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 200),
  description text not null default '',
  owner_id uuid not null references public.profiles (id),
  start_date date,
  end_date date,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint projects_dates_check check (end_date is null or start_date is null or end_date >= start_date)
);
create index projects_owner_idx on public.projects (owner_id);

create table public.project_members (
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.project_role not null default 'member',
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);
create index project_members_user_idx on public.project_members (user_id);

-- Title flag của dự án. Xóa qua API là xóa mềm (deleted_at): flag ẩn khỏi danh sách
-- nhưng công việc vẫn giữ liên kết để hiển thị tag flag đã xóa.
create table public.project_title_flags (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  key text not null check (key ~ '^[a-z0-9][a-z0-9_.-]{0,99}$'),
  name text not null default '',
  description text not null default '',
  enabled boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  deleted_at timestamptz,
  deleted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, key),
  constraint project_title_flags_id_project_key unique (id, project_id)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 300),
  description text not null default '',
  status public.task_status not null default 'todo',
  priority public.task_priority not null default 'medium',
  due_date date,
  completed_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Một công việc có tối đa một title flag, và flag phải thuộc cùng dự án với công việc
  -- (khóa ngoại kép). Chỉ khi flag bị xóa cứng (vd: xóa cả dự án) thì gỡ liên kết,
  -- không xóa công việc. Chặn chọn flag đang tắt / đã xóa khi tạo công việc kiểm tra ở API.
  title_flag_id uuid,
  constraint tasks_title_flag_fkey
    foreign key (title_flag_id, project_id)
    references public.project_title_flags (id, project_id)
    on delete set null (title_flag_id)
);
create index tasks_project_idx on public.tasks (project_id);
create index tasks_due_open_idx on public.tasks (due_date) where status <> 'done';
create index tasks_title_flag_idx on public.tasks (title_flag_id) where title_flag_id is not null;

create table public.task_assignees (
  task_id uuid not null references public.tasks (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  assigned_by uuid references public.profiles (id) on delete set null,
  assigned_at timestamptz not null default now(),
  primary key (task_id, user_id)
);
create index task_assignees_user_idx on public.task_assignees (user_id);

create table public.task_todos (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  content text not null check (length(btrim(content)) between 1 and 500),
  is_done boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index task_todos_task_idx on public.task_todos (task_id, position);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  task_id uuid references public.tasks (id) on delete set null,
  type public.notification_type not null,
  title text not null,
  body text not null default '',
  data jsonb not null default '{}'::jsonb,
  dedupe_key text unique,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_task_idx on public.notifications (task_id);
create index notifications_project_idx on public.notifications (project_id);

-- -----------------------------------------------------------------------------
-- 3. Helper (schema private, không expose qua Data API)
-- -----------------------------------------------------------------------------
create function app_private.is_active_user()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and account_status = 'active'
  );
$$;

create function app_private.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and system_role = 'admin' and account_status = 'active'
  );
$$;

create function app_private.project_role(p_project_id uuid)
returns public.project_role language sql stable security definer set search_path = '' as $$
  select pm.role
  from public.project_members pm
  join public.profiles p on p.id = pm.user_id
  where pm.project_id = p_project_id
    and pm.user_id = auth.uid()
    and p.account_status = 'active';
$$;

create function app_private.can_view_project(p_project_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select app_private.is_admin() or app_private.project_role(p_project_id) is not null;
$$;

create function app_private.can_edit_project_content(p_project_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select app_private.is_admin()
      or app_private.project_role(p_project_id) in ('owner', 'admin', 'member');
$$;

create function app_private.can_manage_project(p_project_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select app_private.is_admin()
      or app_private.project_role(p_project_id) in ('owner', 'admin');
$$;

create function app_private.task_project_id(p_task_id uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select project_id from public.tasks where id = p_task_id;
$$;

-- -----------------------------------------------------------------------------
-- 4. Trigger chung
-- -----------------------------------------------------------------------------
create function app_private.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function app_private.set_updated_at();
create trigger projects_set_updated_at before update on public.projects
  for each row execute function app_private.set_updated_at();
create trigger tasks_set_updated_at before update on public.tasks
  for each row execute function app_private.set_updated_at();
create trigger task_todos_set_updated_at before update on public.task_todos
  for each row execute function app_private.set_updated_at();
create trigger title_flags_set_updated_at before update on public.project_title_flags
  for each row execute function app_private.set_updated_at();

-- Tạo profile khi có user mới (đăng ký email hoặc Google)
create function app_private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url, auth_provider)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      split_part(coalesce(new.email, ''), '@', 1)
    ),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'),
    coalesce(new.raw_app_meta_data ->> 'provider', 'email')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function app_private.handle_new_user();

-- Đồng bộ email khi user đổi email trong auth
create function app_private.handle_user_email_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = coalesce(new.email, email) where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function app_private.handle_user_email_change();

-- Người dùng thường không được tự đổi role / trạng thái / email
create function app_private.protect_profile_columns()
returns trigger language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null or app_private.is_admin() then
    return new; -- service role / SQL editor / admin
  end if;
  if new.system_role is distinct from old.system_role
     or new.account_status is distinct from old.account_status
     or new.status_reason is distinct from old.status_reason
     or new.banned_at is distinct from old.banned_at
     or new.deleted_at is distinct from old.deleted_at
     or new.email is distinct from old.email
     or new.auth_provider is distinct from old.auth_provider then
    raise exception 'Not allowed to change protected profile fields' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger profiles_protect_columns before update on public.profiles
  for each row execute function app_private.protect_profile_columns();

-- Chủ project tự động là member role owner
create function app_private.add_project_owner()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.project_members (project_id, user_id, role)
  values (new.id, new.owner_id, 'owner')
  on conflict (project_id, user_id) do update set role = 'owner';
  return new;
end;
$$;

create trigger projects_add_owner after insert on public.projects
  for each row execute function app_private.add_project_owner();

-- Ghi nhận người tạo / người sửa / thời điểm hoàn thành task
create function app_private.task_audit_fields()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce(auth.uid(), new.created_by);
  end if;
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  if new.status = 'done' and (tg_op = 'INSERT' or old.status is distinct from 'done') then
    new.completed_at := now();
  elsif new.status <> 'done' then
    new.completed_at := null;
  end if;
  return new;
end;
$$;

create trigger tasks_audit_fields before insert or update on public.tasks
  for each row execute function app_private.task_audit_fields();

-- -----------------------------------------------------------------------------
-- 5. Thông báo in-app
-- -----------------------------------------------------------------------------
create function app_private.notify(
  p_user_id uuid,
  p_type public.notification_type,
  p_project_id uuid,
  p_task_id uuid,
  p_title text,
  p_body text,
  p_data jsonb default '{}'::jsonb,
  p_dedupe_key text default null
)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_user_id is null then
    return;
  end if;
  insert into public.notifications (user_id, project_id, task_id, type, title, body, data, dedupe_key)
  select p_user_id, p_project_id, p_task_id, p_type, p_title, p_body, coalesce(p_data, '{}'::jsonb), p_dedupe_key
  from public.profiles p
  where p.id = p_user_id and p.notify_in_app and p.account_status = 'active'
  on conflict (dedupe_key) do nothing;
end;
$$;

-- Người liên quan tới task: người được giao + người tạo
create function app_private.task_watchers(p_task_id uuid)
returns setof uuid language sql stable security definer set search_path = '' as $$
  select user_id from public.task_assignees where task_id = p_task_id
  union
  select created_by from public.tasks where id = p_task_id and created_by is not null;
$$;

create function app_private.status_label(p_status public.task_status)
returns text language sql immutable set search_path = '' as $$
  select case p_status
    when 'todo' then 'Cần làm'
    when 'in_progress' then 'Đang làm'
    when 'blocked' then 'Bị chặn'
    when 'done' then 'Hoàn thành'
  end;
$$;

create function app_private.notify_task_changes()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid;
  v_actor uuid := auth.uid();
  v_type public.notification_type;
  v_body text;
begin
  if new.status is distinct from old.status then
    v_type := 'task_status_changed';
    v_body := format('Trạng thái: %s → %s', app_private.status_label(old.status), app_private.status_label(new.status));
  elsif new.title is distinct from old.title
     or new.description is distinct from old.description
     or new.priority is distinct from old.priority
     or new.due_date is distinct from old.due_date then
    v_type := 'task_updated';
    v_body := 'Thông tin công việc đã được cập nhật.';
  else
    return new;
  end if;

  for v_user in select app_private.task_watchers(new.id) loop
    if v_user is distinct from v_actor then
      perform app_private.notify(
        v_user, v_type, new.project_id, new.id,
        format('Công việc "%s" thay đổi', new.title), v_body,
        jsonb_build_object('old_status', old.status, 'new_status', new.status, 'actor_id', v_actor)
      );
    end if;
  end loop;
  return new;
end;
$$;

create trigger tasks_notify_changes after update on public.tasks
  for each row execute function app_private.notify_task_changes();

create function app_private.notify_task_deleted()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid;
  v_actor uuid := auth.uid();
begin
  -- Task bị xóa theo project (cascade): project đã biến mất, không thông báo
  if not exists (select 1 from public.projects where id = old.project_id) then
    return old;
  end if;
  for v_user in select app_private.task_watchers(old.id) loop
    if v_user is distinct from v_actor then
      perform app_private.notify(
        v_user, 'task_deleted', old.project_id, null,
        format('Công việc "%s" đã bị xóa', old.title), '',
        jsonb_build_object('task_id', old.id, 'actor_id', v_actor)
      );
    end if;
  end loop;
  return old;
end;
$$;

create trigger tasks_notify_deleted before delete on public.tasks
  for each row execute function app_private.notify_task_deleted();

create function app_private.notify_task_assignment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_task record;
  v_actor uuid := auth.uid();
begin
  if tg_op = 'INSERT' then
    select id, title, project_id into v_task from public.tasks where id = new.task_id;
    if new.user_id is distinct from v_actor then
      perform app_private.notify(
        new.user_id, 'task_assigned', v_task.project_id, v_task.id,
        format('Bạn được giao công việc "%s"', v_task.title), '',
        jsonb_build_object('actor_id', v_actor)
      );
    end if;
    return new;
  end if;

  -- DELETE: bỏ qua khi task đang bị xóa (cascade)
  select id, title, project_id into v_task from public.tasks where id = old.task_id;
  if found and old.user_id is distinct from v_actor then
    perform app_private.notify(
      old.user_id, 'task_unassigned', v_task.project_id, v_task.id,
      format('Bạn không còn được giao công việc "%s"', v_task.title), '',
      jsonb_build_object('actor_id', v_actor)
    );
  end if;
  return old;
end;
$$;

create trigger task_assignees_notify after insert or delete on public.task_assignees
  for each row execute function app_private.notify_task_assignment();

-- Thông báo cận deadline (<= 1 ngày) và trễ deadline. Idempotent nhờ dedupe_key.
create function app_private.generate_deadline_notifications(p_user_id uuid default null)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_before integer;
  v_after integer;
  r record;
begin
  select count(*) into v_before from public.notifications;

  for r in
    select t.id, t.title, t.project_id, t.due_date, ta.user_id
    from public.tasks t
    join public.task_assignees ta on ta.task_id = t.id
    join public.projects p on p.id = t.project_id
    where t.status <> 'done'
      and t.due_date is not null
      and t.due_date <= v_today + 1
      and p.archived_at is null
      and (p_user_id is null or ta.user_id = p_user_id)
  loop
    if r.due_date < v_today then
      perform app_private.notify(
        r.user_id, 'task_overdue', r.project_id, r.id,
        format('Công việc "%s" đã trễ hạn', r.title),
        format('Hạn chót: %s', to_char(r.due_date, 'DD/MM/YYYY')),
        jsonb_build_object('due_date', r.due_date),
        format('overdue:%s:%s:%s', r.id, r.user_id, r.due_date)
      );
    else
      perform app_private.notify(
        r.user_id, 'task_due_soon', r.project_id, r.id,
        format('Công việc "%s" sắp đến hạn', r.title),
        format('Hạn chót: %s', to_char(r.due_date, 'DD/MM/YYYY')),
        jsonb_build_object('due_date', r.due_date),
        format('due_soon:%s:%s:%s', r.id, r.user_id, r.due_date)
      );
    end if;
  end loop;

  select count(*) into v_after from public.notifications;
  return v_after - v_before;
end;
$$;

-- RPC công khai: chỉ sinh thông báo deadline cho chính người gọi
create function public.refresh_my_deadline_notifications()
returns integer language sql security invoker set search_path = '' as $$
  select app_private.generate_deadline_notifications(auth.uid());
$$;

-- -----------------------------------------------------------------------------
-- 6. Quyền truy cập + RLS
-- -----------------------------------------------------------------------------
revoke all on schema app_private from public, anon;
grant usage on schema app_private to authenticated, service_role;
revoke all on all functions in schema app_private from public, anon;
grant execute on all functions in schema app_private to authenticated, service_role;

revoke all on function public.refresh_my_deadline_notifications() from public, anon;
grant execute on function public.refresh_my_deadline_notifications() to authenticated;
-- service_role (BE có secret key): auth.uid() = null => quét deadline cho mọi user
grant execute on function public.refresh_my_deadline_notifications() to service_role;

revoke all on all tables in schema public from anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.projects to authenticated;
grant select, insert, update, delete on public.project_members to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;
grant select, insert, update, delete on public.task_assignees to authenticated;
grant select, insert, update, delete on public.task_todos to authenticated;
grant select, update, delete on public.notifications to authenticated;
grant select, insert, update, delete on public.project_title_flags to authenticated;

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.tasks enable row level security;
alter table public.task_assignees enable row level security;
alter table public.task_todos enable row level security;
alter table public.notifications enable row level security;
alter table public.project_title_flags enable row level security;

-- profiles: mọi user đang hoạt động xem được (để tìm & thêm thành viên)
create policy profiles_select on public.profiles for select to authenticated
  using (app_private.is_active_user() and (account_status <> 'deleted' or app_private.is_admin()) or id = auth.uid());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or app_private.is_admin())
  with check (id = auth.uid() or app_private.is_admin());

-- projects
create policy projects_select on public.projects for select to authenticated
  using (app_private.can_view_project(id) or owner_id = auth.uid());
create policy projects_insert on public.projects for insert to authenticated
  with check (owner_id = auth.uid() and app_private.is_active_user());
create policy projects_update on public.projects for update to authenticated
  using (app_private.can_manage_project(id))
  with check (app_private.can_manage_project(id));
create policy projects_delete on public.projects for delete to authenticated
  using (app_private.is_admin() or app_private.project_role(id) = 'owner');

-- project_members
create policy project_members_select on public.project_members for select to authenticated
  using (app_private.can_view_project(project_id));
create policy project_members_insert on public.project_members for insert to authenticated
  with check (app_private.can_manage_project(project_id) and role <> 'owner');
create policy project_members_update on public.project_members for update to authenticated
  using (app_private.can_manage_project(project_id) and role <> 'owner')
  with check (app_private.can_manage_project(project_id) and role <> 'owner');
create policy project_members_delete on public.project_members for delete to authenticated
  using (role <> 'owner' and (app_private.can_manage_project(project_id) or user_id = auth.uid()));

-- tasks
create policy tasks_select on public.tasks for select to authenticated
  using (app_private.can_view_project(project_id));
create policy tasks_insert on public.tasks for insert to authenticated
  with check (app_private.can_edit_project_content(project_id));
create policy tasks_update on public.tasks for update to authenticated
  using (app_private.can_edit_project_content(project_id))
  with check (app_private.can_edit_project_content(project_id));
create policy tasks_delete on public.tasks for delete to authenticated
  using (app_private.can_manage_project(project_id)
         or (created_by = auth.uid() and app_private.can_edit_project_content(project_id)));

-- task_assignees (người được giao phải là thành viên project)
create policy task_assignees_select on public.task_assignees for select to authenticated
  using (app_private.can_view_project(app_private.task_project_id(task_id)));
create policy task_assignees_insert on public.task_assignees for insert to authenticated
  with check (
    app_private.can_edit_project_content(app_private.task_project_id(task_id))
    and exists (
      select 1 from public.project_members pm
      where pm.project_id = app_private.task_project_id(task_id) and pm.user_id = task_assignees.user_id
    )
  );
create policy task_assignees_delete on public.task_assignees for delete to authenticated
  using (app_private.can_edit_project_content(app_private.task_project_id(task_id)));

-- task_todos
create policy task_todos_select on public.task_todos for select to authenticated
  using (app_private.can_view_project(app_private.task_project_id(task_id)));
create policy task_todos_insert on public.task_todos for insert to authenticated
  with check (app_private.can_edit_project_content(app_private.task_project_id(task_id)));
create policy task_todos_update on public.task_todos for update to authenticated
  using (app_private.can_edit_project_content(app_private.task_project_id(task_id)))
  with check (app_private.can_edit_project_content(app_private.task_project_id(task_id)));
create policy task_todos_delete on public.task_todos for delete to authenticated
  using (app_private.can_edit_project_content(app_private.task_project_id(task_id)));

-- notifications: chỉ của chính mình; tạo mới chỉ qua trigger / function nội bộ
create policy notifications_select on public.notifications for select to authenticated
  using (user_id = auth.uid());
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notifications_delete on public.notifications for delete to authenticated
  using (user_id = auth.uid());

-- title flags: thành viên xem; owner/admin/member sửa; owner/admin tạo/xóa
create policy title_flags_select on public.project_title_flags for select to authenticated
  using (app_private.can_view_project(project_id));
create policy title_flags_insert on public.project_title_flags for insert to authenticated
  with check (app_private.can_manage_project(project_id));
create policy title_flags_update on public.project_title_flags for update to authenticated
  using (app_private.can_edit_project_content(project_id))
  with check (app_private.can_edit_project_content(project_id));
create policy title_flags_delete on public.project_title_flags for delete to authenticated
  using (app_private.can_manage_project(project_id));

-- -----------------------------------------------------------------------------
-- 7. Tùy chọn: realtime cho notifications, pg_cron quét deadline mỗi giờ
-- -----------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    execute 'alter publication supabase_realtime add table public.notifications';
  end if;
exception when others then
  raise notice 'Skip realtime publication: %', sqlerrm;
end
$$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'task-deadline-notifications';
    perform cron.schedule(
      'task-deadline-notifications', '0 * * * *',
      'select app_private.generate_deadline_notifications(null)'
    );
  end if;
exception when others then
  raise notice 'Skip pg_cron schedule: %', sqlerrm;
end
$$;

-- -----------------------------------------------------------------------------
-- 8. Backfill profile cho các tài khoản đã tồn tại
-- -----------------------------------------------------------------------------
insert into public.profiles (id, email, full_name, avatar_url, auth_provider)
select
  u.id,
  coalesce(u.email, ''),
  coalesce(
    nullif(u.raw_user_meta_data ->> 'full_name', ''),
    nullif(u.raw_user_meta_data ->> 'name', ''),
    split_part(coalesce(u.email, ''), '@', 1)
  ),
  coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture'),
  coalesce(u.raw_app_meta_data ->> 'provider', 'email')
from auth.users u
on conflict (id) do nothing;

-- Để cấp quyền admin hệ thống cho một tài khoản, chạy (thay email):
--   update public.profiles set system_role = 'admin' where lower(email) = lower('admin@example.com');
