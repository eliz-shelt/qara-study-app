-- Sessions, passages, resources, the shared ESV verse cache, publishing, and
-- reading verse text.
-- Decision: docs/decisions/006-verse-identity.md

-- A verse reference is BBCCCVVV: book 1-66, chapter >= 1, verse >= 1.
-- Verse counts per chapter are checked by supabase/functions/_shared/bible.
create domain public.verse_ref as integer
  constraint verse_ref_format
  check (
    value / 1000000 between 1 and 66
    and value / 1000 % 1000 >= 1
    and value % 1000 >= 1
  );

-- Tables

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references public.studies (id) on delete cascade,
  title text not null
    constraint sessions_title_length
    check (title = btrim(title) and char_length(title) between 1 and 200),
  meeting_at timestamptz,
  status text not null default 'draft'
    constraint sessions_status
    check (status in ('draft', 'published')),
  created_at timestamptz not null default now()
);

create index sessions_study_id_idx on public.sessions (study_id);

-- Passages may cross chapters but not books. Equal sort values are allowed so
-- reordering is a plain update; readers break ties by id.
create table public.passages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  start_ref public.verse_ref not null,
  end_ref public.verse_ref not null,
  sort integer not null default 0
    constraint passages_sort_nonnegative
    check (sort >= 0),
  constraint passages_range_order check (start_ref <= end_ref),
  constraint passages_same_book check (start_ref / 1000000 = end_ref / 1000000)
);

create index passages_session_id_sort_idx on public.passages (session_id, sort);

-- A link may carry an optional body as its label.
create table public.resources (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  type text not null
    constraint resources_type
    check (type in ('text', 'link')),
  body text
    constraint resources_body_length
    check (char_length(btrim(body)) between 1 and 4000),
  url text
    constraint resources_url_format
    check (url ~* '^https?://\S+$' and char_length(url) <= 2000),
  sort integer not null default 0
    constraint resources_sort_nonnegative
    check (sort >= 0),
  constraint resources_content_matches_type check (
    (type = 'text' and body is not null and url is null)
    or (type = 'link' and url is not null)
  )
);

create index resources_session_id_sort_idx on public.resources (session_id, sort);

-- One row per verse for the whole app. Nothing references it by foreign key,
-- so removing a passage never removes anchors or cached text.
create table public.esv_verses (
  verse_ref public.verse_ref primary key,
  text text not null
    constraint esv_verses_text_not_blank
    check (btrim(text) <> ''),
  fetched_at timestamptz not null default now()
);

-- Grants. Clients never write status, never insert passages, and never touch
-- esv_verses; publish_session and fetch-passage (plan.md 4.2) do those.

revoke all on public.sessions, public.passages, public.resources, public.esv_verses
  from anon, authenticated;

grant select on public.sessions, public.passages, public.resources to authenticated;

grant insert (study_id, title, meeting_at) on public.sessions to authenticated;
grant update (title, meeting_at) on public.sessions to authenticated;
grant delete on public.sessions to authenticated;

grant update (sort) on public.passages to authenticated;
grant delete on public.passages to authenticated;

grant insert (session_id, type, body, url, sort) on public.resources to authenticated;
grant update (body, url, sort) on public.resources to authenticated;
grant delete on public.resources to authenticated;

-- Session access helpers

-- The single draft-visibility rule: leaders read every session, members read
-- published ones. Takes row values so the sessions policy can check a row
-- that an INSERT ... RETURNING has not yet made visible to other queries.
create function private.can_read_study_session(target_study_id uuid, session_status text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select private.is_study_leader(target_study_id)
    or (session_status = 'published' and private.is_study_member(target_study_id));
$$;

create function private.can_read_session(target_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.sessions as session
    where session.id = target_session_id
      and private.can_read_study_session(session.study_id, session.status)
  );
$$;

create function private.can_lead_session(target_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.sessions as session
    where session.id = target_session_id
      and private.is_study_leader(session.study_id)
  );
$$;

revoke execute on function private.can_read_study_session(uuid, text) from public, anon;
revoke execute on function private.can_read_session(uuid) from public, anon;
revoke execute on function private.can_lead_session(uuid) from public, anon;
grant execute on function private.can_read_study_session(uuid, text) to authenticated;
grant execute on function private.can_read_session(uuid) to authenticated;
grant execute on function private.can_lead_session(uuid) to authenticated;

-- Row-level security

alter table public.sessions enable row level security;
alter table public.passages enable row level security;
alter table public.resources enable row level security;
alter table public.esv_verses enable row level security;

create policy "Leaders and members of published sessions read sessions"
on public.sessions
for select
to authenticated
using (private.can_read_study_session(study_id, status));

create policy "Leaders create sessions"
on public.sessions
for insert
to authenticated
with check (private.is_study_leader(study_id));

create policy "Leaders update sessions"
on public.sessions
for update
to authenticated
using (private.is_study_leader(study_id))
with check (private.is_study_leader(study_id));

create policy "Leaders delete sessions"
on public.sessions
for delete
to authenticated
using (private.is_study_leader(study_id));

create policy "Readers of a session read its passages"
on public.passages
for select
to authenticated
using (private.can_read_session(session_id));

create policy "Leaders reorder passages"
on public.passages
for update
to authenticated
using (private.can_lead_session(session_id))
with check (private.can_lead_session(session_id));

create policy "Leaders delete passages"
on public.passages
for delete
to authenticated
using (private.can_lead_session(session_id));

create policy "Readers of a session read its resources"
on public.resources
for select
to authenticated
using (private.can_read_session(session_id));

create policy "Leaders create resources"
on public.resources
for insert
to authenticated
with check (private.can_lead_session(session_id));

create policy "Leaders update resources"
on public.resources
for update
to authenticated
using (private.can_lead_session(session_id))
with check (private.can_lead_session(session_id));

create policy "Leaders delete resources"
on public.resources
for delete
to authenticated
using (private.can_lead_session(session_id));

-- Publishing. There is no unpublish.

create function public.publish_session(session_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated'
      using errcode = 'insufficient_privilege';
  end if;

  -- A missing session and one the caller does not lead raise the same error.
  if not private.can_lead_session(publish_session.session_id) then
    raise exception 'session_not_found'
      using errcode = 'no_data_found';
  end if;

  update public.sessions
  set status = 'published'
  where id = publish_session.session_id
    and status = 'draft';
end;
$$;

revoke execute on function public.publish_session(uuid) from public, anon;
grant execute on function public.publish_session(uuid) to authenticated;

-- Reading verse text. The only way clients read esv_verses.

create function public.session_verses(session_id uuid)
returns table (passage_id uuid, verse_ref integer, text text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.can_read_session(session_verses.session_id) then
    raise exception 'session_not_found'
      using errcode = 'no_data_found';
  end if;

  return query
  select passage.id, verse.verse_ref::integer, verse.text
  from public.passages as passage
  join public.esv_verses as verse
    on verse.verse_ref between passage.start_ref and passage.end_ref
  where passage.session_id = session_verses.session_id
  order by passage.sort, passage.id, verse.verse_ref;
end;
$$;

revoke execute on function public.session_verses(uuid) from public, anon;
grant execute on function public.session_verses(uuid) to authenticated;
