-- Voice memos on posts and replies, stored in the private `voice` bucket at
-- {study_id}/{session_id}/{post_or_reply_id}.m4a.
-- Decisions: docs/decisions/007-posts-model.md, docs/decisions/009-deletion-semantics.md,
-- docs/decisions/013-voice-format.md

-- Bucket. 3 MiB holds 90 seconds of AAC up to about 270 kbit/s.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('voice', 'voice', false, 3145728, array['audio/mp4']);

-- Content. A live row has text, a voice memo, or both. A tombstone has
-- neither.

alter table public.posts drop constraint posts_body_present;

alter table public.posts
  add constraint posts_content_present check (
    (
      deleted_at is null
      and (
        char_length(btrim(body)) between 1 and 4000
        or (body = '' and audio_path is not null)
      )
    )
    or (deleted_at is not null and body = '' and audio_path is null)
  );

alter table public.replies drop constraint replies_body_present;

alter table public.replies
  add constraint replies_content_present check (
    (
      deleted_at is null
      and (
        char_length(btrim(body)) between 1 and 4000
        or (body = '' and audio_path is not null)
      )
    )
    or (deleted_at is not null and body = '' and audio_path is null)
  );

-- Grants. The client chooses the row id so a voice-only row can carry its
-- audio path at insert and still satisfy the content check.

grant insert (id, audio_path) on public.posts to authenticated;
grant update (audio_path) on public.posts to authenticated;
grant insert (id, audio_path) on public.replies to authenticated;
grant update (audio_path) on public.replies to authenticated;

-- Voice paths

create function private.post_voice_path(target_session_id uuid, target_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select session.study_id::text || '/' || session.id::text || '/' || target_id::text || '.m4a'
  from public.sessions as session
  where session.id = target_session_id;
$$;

create function private.reply_voice_path(target_post_id uuid, target_reply_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select private.post_voice_path(post.session_id, target_reply_id)
  from public.posts as post
  where post.id = target_post_id;
$$;

-- Only adults attach voice, and only at the row's own path.
create function private.can_attach_voice(target_audio_path text, expected_path text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select target_audio_path is null
    or (
      target_audio_path = expected_path
      and private.is_adult((select auth.uid()))
    );
$$;

-- One id segment must name exactly one row, so a post and a reply never share
-- an id.
create function private.guard_voice_owner_id()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.posts as post where post.id = new.id)
    or exists (select 1 from public.replies as reply where reply.id = new.id)
  then
    raise exception 'This id is already in use.'
      using errcode = '23505';
  end if;
  return new;
end;
$$;

create trigger guard_voice_owner_id
before insert on public.posts
for each row
execute function private.guard_voice_owner_id();

create trigger guard_voice_owner_id
before insert on public.replies
for each row
execute function private.guard_voice_owner_id();

-- Storage object helpers

create function private.voice_object_id(object_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select (
    pg_catalog.regexp_match(
      object_name,
      '^[^/]+/[^/]+/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.m4a$'
    )
  )[1]::uuid;
$$;

-- The post or reply a voice object belongs to. Returns no row unless the
-- object name is exactly that row's path, so a mismatched study or session
-- folder matches nothing.
create function private.voice_object_owner(object_name text)
returns table (post_id uuid, author_id uuid, deleted_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select post.id, post.author_id, post.deleted_at
  from public.posts as post
  where post.id = private.voice_object_id(object_name)
    and object_name = private.post_voice_path(post.session_id, post.id)
  union all
  select reply.post_id, reply.author_id, reply.deleted_at
  from public.replies as reply
  where reply.id = private.voice_object_id(object_name)
    and object_name = private.reply_voice_path(reply.post_id, reply.id);
$$;

create function private.can_read_voice(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from private.voice_object_owner(object_name) as owner
    where private.can_read_post(owner.post_id)
  );
$$;

create function private.can_upload_voice(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_adult((select auth.uid()))
    and exists (
      select 1
      from private.voice_object_owner(object_name) as owner
      where owner.author_id = (select auth.uid())
        and owner.deleted_at is null
        and private.can_read_post(owner.post_id)
    );
$$;

create function private.can_delete_voice(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from private.voice_object_owner(object_name) as owner
    where (
        owner.author_id = (select auth.uid())
        and private.can_read_post(owner.post_id)
      )
      or private.can_lead_post(owner.post_id)
  );
$$;

revoke execute on function private.post_voice_path(uuid, uuid) from public, anon;
revoke execute on function private.reply_voice_path(uuid, uuid) from public, anon;
revoke execute on function private.can_attach_voice(text, text) from public, anon;
revoke execute on function private.guard_voice_owner_id() from public, anon, authenticated;
revoke execute on function private.voice_object_id(text) from public, anon;
revoke execute on function private.voice_object_owner(text) from public, anon;
revoke execute on function private.can_read_voice(text) from public, anon;
revoke execute on function private.can_upload_voice(text) from public, anon;
revoke execute on function private.can_delete_voice(text) from public, anon;

grant execute on function private.post_voice_path(uuid, uuid) to authenticated;
grant execute on function private.reply_voice_path(uuid, uuid) to authenticated;
grant execute on function private.can_attach_voice(text, text) to authenticated;
grant execute on function private.voice_object_id(text) to authenticated;
grant execute on function private.voice_object_owner(text) to authenticated;
grant execute on function private.can_read_voice(text) to authenticated;
grant execute on function private.can_upload_voice(text) to authenticated;
grant execute on function private.can_delete_voice(text) to authenticated;

-- Post and reply policies gain the voice rule.

alter policy "Members post on covered verses of published sessions"
on public.posts
with check (
  author_id = (select auth.uid())
  and private.can_post_in_session(session_id)
  and private.session_covers(session_id, start_ref)
  and private.session_covers(session_id, end_ref)
  and private.can_attach_voice(audio_path, private.post_voice_path(session_id, id))
);

alter policy "Authors edit their posts"
on public.posts
with check (
  author_id = (select auth.uid())
  and private.can_read_session_post(session_id, is_public, author_id)
  and private.can_attach_voice(audio_path, private.post_voice_path(session_id, id))
);

alter policy "Members reply to a post they can read"
on public.replies
with check (
  author_id = (select auth.uid())
  and private.can_read_post(post_id)
  and (
    parent_reply_id is null
    or private.reply_on_post(parent_reply_id, post_id)
  )
  and private.can_attach_voice(audio_path, private.reply_voice_path(post_id, id))
);

alter policy "Authors edit their replies"
on public.replies
with check (
  author_id = (select auth.uid())
  and deleted_at is null
  and private.can_read_post(post_id)
  and private.can_attach_voice(audio_path, private.reply_voice_path(post_id, id))
);

-- Storage policies. No update policy: replacing a memo is delete then upload.

create policy "Readers of a post read its voice memos"
on storage.objects
for select
to authenticated
using (bucket_id = 'voice' and private.can_read_voice(name));

create policy "Adult authors upload voice memos"
on storage.objects
for insert
to authenticated
with check (bucket_id = 'voice' and private.can_upload_voice(name));

create policy "Authors and leaders delete voice memos"
on storage.objects
for delete
to authenticated
using (bucket_id = 'voice' and private.can_delete_voice(name));
