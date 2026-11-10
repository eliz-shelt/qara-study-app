-- Comments and questions anchored to a span of verse text.
-- Decisions: docs/decisions/006-verse-identity.md, docs/decisions/007-posts-model.md,
-- docs/decisions/009-deletion-semantics.md, docs/decisions/012-text-anchors.md

-- Tables

-- Anchors reference verses by ref, never passages or scripture rows, so
-- removing a passage leaves its posts in place. Offsets index each verse's
-- plain text; end_offset is exclusive.
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null,
  kind text not null
    constraint posts_kind
    check (kind in ('comment', 'question')),
  is_public boolean not null default true,
  body text not null
    constraint posts_body_length
    check (char_length(btrim(body)) between 1 and 4000),
  audio_path text,
  start_ref public.verse_ref not null,
  start_offset integer not null
    constraint posts_start_offset_nonnegative
    check (start_offset >= 0),
  end_ref public.verse_ref not null,
  end_offset integer not null
    constraint posts_end_offset_nonnegative
    check (end_offset >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint posts_comment_is_public check (kind <> 'comment' or is_public),
  constraint posts_anchor_same_book check (start_ref / 1000000 = end_ref / 1000000),
  constraint posts_anchor_order check ((start_ref, start_offset) <= (end_ref, end_offset))
);

create index posts_session_id_idx on public.posts (session_id);
create index posts_author_id_idx on public.posts (author_id);

-- Grants. Anchors, kind, and authorship never change after insert.

revoke all on public.posts from anon, authenticated;

grant select on public.posts to authenticated;
grant insert (session_id, author_id, kind, body, start_ref, start_offset, end_ref, end_offset)
  on public.posts to authenticated;
grant update (body) on public.posts to authenticated;
grant delete on public.posts to authenticated;

-- Post access helpers

create function private.session_covers(target_session_id uuid, target_verse_ref integer)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.passages as passage
    where passage.session_id = target_session_id
      and target_verse_ref between passage.start_ref and passage.end_ref
  );
$$;

create function private.can_post_in_session(target_session_id uuid)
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
      and session.status = 'published'
      and private.is_study_member(session.study_id)
  );
$$;

-- The single post-visibility rule. Takes row values so the posts policy can
-- check a row that an INSERT ... RETURNING has not yet made visible to other
-- queries. plan.md 5.4 adds private questions.
create function private.can_read_session_post(target_session_id uuid, post_is_public boolean)
returns boolean
language sql
stable
set search_path = ''
as $$
  select post_is_public and private.can_post_in_session(target_session_id);
$$;

create function private.can_read_post(target_post_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.posts as post
    where post.id = target_post_id
      and private.can_read_session_post(post.session_id, post.is_public)
  );
$$;

create function private.is_readable_post_author(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.posts as post
    where post.author_id = target_user_id
      and private.can_read_session_post(post.session_id, post.is_public)
  );
$$;

revoke execute on function private.session_covers(uuid, integer) from public, anon;
revoke execute on function private.can_post_in_session(uuid) from public, anon;
revoke execute on function private.can_read_session_post(uuid, boolean) from public, anon;
revoke execute on function private.can_read_post(uuid) from public, anon;
revoke execute on function private.is_readable_post_author(uuid) from public, anon;
grant execute on function private.session_covers(uuid, integer) to authenticated;
grant execute on function private.can_post_in_session(uuid) to authenticated;
grant execute on function private.can_read_session_post(uuid, boolean) to authenticated;
grant execute on function private.can_read_post(uuid) to authenticated;
grant execute on function private.is_readable_post_author(uuid) to authenticated;

-- Row-level security

alter table public.posts enable row level security;

create policy "Readers of a post read it"
on public.posts
for select
to authenticated
using (private.can_read_session_post(session_id, is_public));

create policy "Members comment on covered verses of published sessions"
on public.posts
for insert
to authenticated
with check (
  author_id = (select auth.uid())
  and kind = 'comment'
  and private.can_post_in_session(session_id)
  and private.session_covers(session_id, start_ref)
  and private.session_covers(session_id, end_ref)
);

create policy "Authors edit their posts"
on public.posts
for update
to authenticated
using (
  author_id = (select auth.uid())
  and private.can_read_session_post(session_id, is_public)
)
with check (
  author_id = (select auth.uid())
  and private.can_read_session_post(session_id, is_public)
);

create policy "Authors delete their posts"
on public.posts
for delete
to authenticated
using (
  author_id = (select auth.uid())
  and private.can_read_session_post(session_id, is_public)
);

create policy "Leaders delete posts in their sessions"
on public.posts
for delete
to authenticated
using (private.can_lead_session(session_id));

-- Members who left keep their names on posts others can still read
-- (spec.md §5.2).
create policy "Readers of a post read its author's profile"
on public.profiles
for select
to authenticated
using (private.is_readable_post_author(id));

-- Edit time

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

revoke execute on function private.set_updated_at() from public, anon, authenticated;

create trigger set_updated_at
before update on public.posts
for each row
execute function private.set_updated_at();
