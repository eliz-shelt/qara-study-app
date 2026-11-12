-- Private questions: readable only by the asker and the study's leaders.
-- Decision: docs/decisions/007-posts-model.md.

-- The post-visibility rule now also takes the author, so a private question
-- is readable by its asker and by leaders. Replies follow through
-- can_read_post.
create function private.can_read_session_post(
  target_session_id uuid,
  post_is_public boolean,
  post_author_id uuid
)
returns boolean
language sql
stable
set search_path = ''
as $$
  select private.can_post_in_session(target_session_id)
    and (
      post_is_public
      or post_author_id = (select auth.uid())
      or private.can_lead_session(target_session_id)
    );
$$;

revoke execute on function private.can_read_session_post(uuid, boolean, uuid) from public, anon;
grant execute on function private.can_read_session_post(uuid, boolean, uuid) to authenticated;

create or replace function private.can_read_post(target_post_id uuid)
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
      and private.can_read_session_post(post.session_id, post.is_public, post.author_id)
  );
$$;

create or replace function private.is_readable_post_author(target_user_id uuid)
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
      and private.can_read_session_post(post.session_id, post.is_public, post.author_id)
  );
$$;

-- Policies

drop policy "Readers of a post read it" on public.posts;
drop policy "Members comment on covered verses of published sessions" on public.posts;
drop policy "Authors edit their posts" on public.posts;
drop policy "Authors delete their posts" on public.posts;

drop function private.can_read_session_post(uuid, boolean);

create policy "Readers of a post read it"
on public.posts
for select
to authenticated
using (private.can_read_session_post(session_id, is_public, author_id));

create policy "Members post on covered verses of published sessions"
on public.posts
for insert
to authenticated
with check (
  author_id = (select auth.uid())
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
  and private.can_read_session_post(session_id, is_public, author_id)
)
with check (
  author_id = (select auth.uid())
  and private.can_read_session_post(session_id, is_public, author_id)
);

create policy "Authors delete their posts"
on public.posts
for delete
to authenticated
using (
  author_id = (select auth.uid())
  and private.can_read_session_post(session_id, is_public, author_id)
);

-- Grants. Askers choose visibility at insert and may make a question public
-- later. kind stays fixed after insert.

grant insert (is_public) on public.posts to authenticated;
grant update (is_public) on public.posts to authenticated;

-- RLS WITH CHECK sees only the new row, so a trigger blocks public to private.

create function private.guard_post_visibility()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.is_public and not new.is_public then
    raise exception 'A public post cannot be made private.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke execute on function private.guard_post_visibility() from public, anon, authenticated;

create trigger guard_post_visibility
before update of is_public on public.posts
for each row
execute function private.guard_post_visibility();
