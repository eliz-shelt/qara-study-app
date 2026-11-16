-- One shared discussion-plan draft per published session.
-- The text lives in the private `discussion-plans` bucket at
-- {study_id}/{session_id}.md. The row is the link and the permission check.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('discussion-plans', 'discussion-plans', false, 65536, array['text/markdown']);

create table public.discussion_plans (
  session_id uuid primary key references public.sessions (id) on delete cascade,
  storage_path text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.discussion_plans enable row level security;

revoke all on public.discussion_plans from public, anon, authenticated;
grant select (session_id, storage_path, created_at, updated_at)
  on public.discussion_plans to authenticated;
grant insert (session_id, storage_path) on public.discussion_plans to authenticated;
grant update (updated_at) on public.discussion_plans to authenticated;
grant delete on public.discussion_plans to authenticated;

-- Path helpers

create function private.discussion_plan_path(target_session_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select session.study_id::text || '/' || session.id::text || '.md'
  from public.sessions as session
  where session.id = target_session_id
    and session.status = 'published';
$$;

create function private.discussion_plan_session_id(object_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select (
    pg_catalog.regexp_match(
      object_name,
      '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.md$'
    )
  )[1]::uuid;
$$;

create function private.can_write_discussion_plan(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.sessions as session
    where session.id = private.discussion_plan_session_id(object_name)
      and object_name = private.discussion_plan_path(session.id)
      and private.is_study_leader(session.study_id)
  );
$$;

create function private.can_read_discussion_plan(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.discussion_plans as plan
    join public.sessions as session on session.id = plan.session_id
    where plan.storage_path = object_name
      and private.is_study_leader(session.study_id)
  );
$$;

create function private.guard_discussion_plan_path()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  expected text;
begin
  expected := private.discussion_plan_path(new.session_id);
  if expected is null or new.storage_path is distinct from expected then
    raise exception 'A discussion plan must use its session path.'
      using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' and new.storage_path is distinct from old.storage_path then
    raise exception 'A discussion plan path cannot change.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger guard_discussion_plan_path
before insert or update on public.discussion_plans
for each row
execute function private.guard_discussion_plan_path();

create function private.delete_discussion_plan_object()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_catalog.set_config('storage.allow_delete_query', 'true', true);
  delete from storage.objects
  where bucket_id = 'discussion-plans'
    and name = old.storage_path;
  return old;
end;
$$;

create trigger delete_discussion_plan_object
before delete on public.discussion_plans
for each row
execute function private.delete_discussion_plan_object();

revoke execute on function private.discussion_plan_path(uuid) from public, anon;
revoke execute on function private.discussion_plan_session_id(text) from public, anon;
revoke execute on function private.can_write_discussion_plan(text) from public, anon;
revoke execute on function private.can_read_discussion_plan(text) from public, anon;
revoke execute on function private.guard_discussion_plan_path() from public, anon, authenticated;
revoke execute on function private.delete_discussion_plan_object() from public, anon, authenticated;

grant execute on function private.discussion_plan_path(uuid) to authenticated;
grant execute on function private.discussion_plan_session_id(text) to authenticated;
grant execute on function private.can_write_discussion_plan(text) to authenticated;
grant execute on function private.can_read_discussion_plan(text) to authenticated;

-- Row policies

create policy "Leaders read their study's discussion plan"
on public.discussion_plans
for select
to authenticated
using (
  exists (
    select 1
    from public.sessions as session
    where session.id = discussion_plans.session_id
      and private.is_study_leader(session.study_id)
  )
);

create policy "Leaders save a discussion plan for a published session"
on public.discussion_plans
for insert
to authenticated
with check (
  storage_path = private.discussion_plan_path(session_id)
  and exists (
    select 1
    from public.sessions as session
    where session.id = discussion_plans.session_id
      and private.is_study_leader(session.study_id)
  )
);

create policy "Leaders refresh their study's discussion plan"
on public.discussion_plans
for update
to authenticated
using (
  exists (
    select 1
    from public.sessions as session
    where session.id = discussion_plans.session_id
      and private.is_study_leader(session.study_id)
  )
)
with check (
  storage_path = private.discussion_plan_path(session_id)
  and exists (
    select 1
    from public.sessions as session
    where session.id = discussion_plans.session_id
      and private.is_study_leader(session.study_id)
  )
);

create policy "Leaders delete their study's discussion plan"
on public.discussion_plans
for delete
to authenticated
using (
  exists (
    select 1
    from public.sessions as session
    where session.id = discussion_plans.session_id
      and private.is_study_leader(session.study_id)
  )
);

-- Storage policies. Update is allowed so a leader can replace the same file.

create policy "Leaders read their study's discussion plan file"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'discussion-plans'
  and private.can_read_discussion_plan(name)
);

create policy "Leaders upload their study's discussion plan file"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'discussion-plans'
  and private.can_write_discussion_plan(name)
);

create policy "Leaders replace their study's discussion plan file"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'discussion-plans'
  and private.can_write_discussion_plan(name)
)
with check (
  bucket_id = 'discussion-plans'
  and private.can_write_discussion_plan(name)
);

create policy "Leaders delete their study's discussion plan file"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'discussion-plans'
  and private.can_write_discussion_plan(name)
);
