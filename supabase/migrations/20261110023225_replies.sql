-- Nested replies on a post, and tombstones for deleted posts or replies that
-- still have replies. Decisions: docs/decisions/007-posts-model.md,
-- docs/decisions/009-deletion-semantics.md.

-- Tables

alter table public.posts
  add column deleted_at timestamptz;

alter table public.posts drop constraint posts_body_length;

alter table public.posts
  add constraint posts_body_present check (
    (
      deleted_at is null
      and char_length(btrim(body)) between 1 and 4000
    )
    or (deleted_at is not null and body = '')
  );

-- A reply stores no verse span. The thread stays on its post's anchor.
-- parent_reply_id nests a reply under another reply on the same post.
create table public.replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  parent_reply_id uuid references public.replies (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null,
  body text not null,
  audio_path text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint replies_not_own_parent check (parent_reply_id is distinct from id),
  constraint replies_body_present check (
    (
      deleted_at is null
      and char_length(btrim(body)) between 1 and 4000
    )
    or (deleted_at is not null and body = '')
  )
);

create index replies_post_id_idx on public.replies (post_id);
create index replies_parent_reply_id_idx on public.replies (parent_reply_id);
create index replies_author_id_idx on public.replies (author_id);

-- Grants. Authorship, the parent, and the tombstone never change through a
-- client update. audio_path waits for voice.

revoke all on public.replies from anon, authenticated;

grant select on public.replies to authenticated;
grant insert (post_id, parent_reply_id, author_id, body)
  on public.replies to authenticated;
grant update (body) on public.replies to authenticated;
grant delete on public.replies to authenticated;

-- Reply access helpers

create function private.can_lead_post(target_post_id uuid)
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
      and private.can_lead_session(post.session_id)
  );
$$;

create function private.reply_on_post(target_reply_id uuid, target_post_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.replies as reply
    where reply.id = target_reply_id
      and reply.post_id = target_post_id
  );
$$;

create function private.is_readable_reply_author(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.replies as reply
    where reply.author_id = target_user_id
      and private.can_read_post(reply.post_id)
  );
$$;

-- Keeps a nested reply on the same post, and rejects a cycle.
create function private.guard_reply_parent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  parent_post uuid;
  ancestor uuid;
  depth integer := 0;
begin
  if tg_op = 'UPDATE'
    and new.parent_reply_id is not distinct from old.parent_reply_id
  then
    return new;
  end if;

  if new.parent_reply_id is null then
    return new;
  end if;

  select reply.post_id
  into parent_post
  from public.replies as reply
  where reply.id = new.parent_reply_id;

  if parent_post is null or parent_post is distinct from new.post_id then
    raise exception 'A reply must stay on its comment.'
      using errcode = '23514';
  end if;

  ancestor := new.parent_reply_id;
  while ancestor is not null loop
    if ancestor = new.id or depth > 100 then
      raise exception 'A reply cannot be nested under itself.'
        using errcode = '23514';
    end if;
    depth := depth + 1;
    select reply.parent_reply_id
    into ancestor
    from public.replies as reply
    where reply.id = ancestor;
  end loop;

  return new;
end;
$$;

-- A direct delete of a post that still has replies becomes a tombstone.
-- A cascade from the session or study (trigger depth above 1) removes the row.
-- The migration role owns this function and bypasses row level security, so
-- the update can clear authorship and the body.
create function private.tombstone_post_with_replies()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if pg_catalog.pg_trigger_depth() = 1
    and exists (
      select 1
      from public.replies as reply
      where reply.post_id = old.id
    )
  then
    update public.posts
    set
      body = '',
      author_id = null,
      audio_path = null,
      deleted_at = pg_catalog.now()
    where id = old.id;
    return null;
  end if;
  return old;
end;
$$;

create function private.tombstone_reply_with_children()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if pg_catalog.pg_trigger_depth() = 1
    and exists (
      select 1
      from public.replies as child
      where child.parent_reply_id = old.id
    )
  then
    update public.replies
    set
      body = '',
      author_id = null,
      audio_path = null,
      deleted_at = pg_catalog.now()
    where id = old.id;
    return null;
  end if;
  return old;
end;
$$;

revoke execute on function private.can_lead_post(uuid) from public, anon;
revoke execute on function private.reply_on_post(uuid, uuid) from public, anon;
revoke execute on function private.is_readable_reply_author(uuid) from public, anon;
revoke execute on function private.guard_reply_parent() from public, anon, authenticated;
revoke execute on function private.tombstone_post_with_replies() from public, anon, authenticated;
revoke execute on function private.tombstone_reply_with_children() from public, anon, authenticated;

grant execute on function private.can_lead_post(uuid) to authenticated;
grant execute on function private.reply_on_post(uuid, uuid) to authenticated;
grant execute on function private.is_readable_reply_author(uuid) to authenticated;

-- Row-level security

alter table public.replies enable row level security;

create policy "Readers of a post read its replies"
on public.replies
for select
to authenticated
using (private.can_read_post(post_id));

create policy "Members reply to a post they can read"
on public.replies
for insert
to authenticated
with check (
  author_id = (select auth.uid())
  and private.can_read_post(post_id)
  and (
    parent_reply_id is null
    or private.reply_on_post(parent_reply_id, post_id)
  )
);

create policy "Authors edit their replies"
on public.replies
for update
to authenticated
using (
  author_id = (select auth.uid())
  and deleted_at is null
  and private.can_read_post(post_id)
)
with check (
  author_id = (select auth.uid())
  and deleted_at is null
  and private.can_read_post(post_id)
);

create policy "Authors delete their replies"
on public.replies
for delete
to authenticated
using (
  author_id = (select auth.uid())
  and private.can_read_post(post_id)
);

create policy "Leaders delete replies on their posts"
on public.replies
for delete
to authenticated
using (private.can_lead_post(post_id));

-- Members who left keep their names on replies others can still read
-- (spec.md §5.2).
create policy "Readers of a reply read its author's profile"
on public.profiles
for select
to authenticated
using (private.is_readable_reply_author(id));

-- Edit time and nesting

create trigger set_updated_at
before update on public.replies
for each row
execute function private.set_updated_at();

create trigger guard_reply_parent
before insert or update on public.replies
for each row
execute function private.guard_reply_parent();

create trigger tombstone_post_with_replies
before delete on public.posts
for each row
execute function private.tombstone_post_with_replies();

create trigger tombstone_reply_with_children
before delete on public.replies
for each row
execute function private.tombstone_reply_with_children();
