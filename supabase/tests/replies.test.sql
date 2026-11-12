-- Replies: nested under a post, visible with that post, and kept when the
-- post is deleted. Decisions: docs/decisions/007-posts-model.md,
-- docs/decisions/009-deletion-semantics.md.
begin;
select plan(34);

-- Users: L (study admin), M and N (members), and X (outsider) are adults.
select tests.create_user(
  'bbbbbbbb-0000-4000-8000-0000000000a1',
  'replies-l@example.com',
  'replies_leader',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'bbbbbbbb-0000-4000-8000-0000000000c1',
  'replies-m@example.com',
  'replies_member',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'bbbbbbbb-0000-4000-8000-0000000000c2',
  'replies-n@example.com',
  'replies_neighbor',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'bbbbbbbb-0000-4000-8000-0000000000f1',
  'replies-x@example.com',
  'replies_outsider',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);

-- L creates the study and a published session on John 1:1-5. M and N join.
select tests.authenticate_as('bbbbbbbb-0000-4000-8000-0000000000a1');
select set_config(
  'tests.study_id',
  public.create_study('Replies Study')::text,
  true
);

insert into public.sessions (study_id, title)
values (current_setting('tests.study_id')::uuid, 'Published Session');

reset role;
select set_config(
  'tests.session_id',
  (
    select id::text
    from public.sessions
    where study_id = current_setting('tests.study_id')::uuid
      and title = 'Published Session'
  ),
  true
);
select set_config(
  'tests.code',
  (
    select code
    from public.invites
    where study_id = current_setting('tests.study_id')::uuid
  ),
  true
);

select tests.authenticate_as('bbbbbbbb-0000-4000-8000-0000000000a1');
select public.add_passage(
  current_setting('tests.session_id')::uuid,
  43001001,
  43001005
);
select public.publish_session(current_setting('tests.session_id')::uuid);

reset role;
select tests.authenticate_as('bbbbbbbb-0000-4000-8000-0000000000c1');
select public.join_study(current_setting('tests.code'));
reset role;
select tests.authenticate_as('bbbbbbbb-0000-4000-8000-0000000000c2');
select public.join_study(current_setting('tests.code'));

-- M comments. N replies, M replies under that, and M replies one level deeper.
reset role;
select tests.authenticate_as('bbbbbbbb-0000-4000-8000-0000000000c1');

insert into public.posts
  (session_id, author_id, kind, body, start_ref, start_offset, end_ref, end_offset)
values (
  current_setting('tests.session_id')::uuid,
  'bbbbbbbb-0000-4000-8000-0000000000c1',
  'comment',
  'What beginning is this?',
  43001001, 0, 43001001, 16
);

reset role;
select set_config(
  'tests.post_id',
  (
    select id::text
    from public.posts
    where session_id = current_setting('tests.session_id')::uuid
      and body = 'What beginning is this?'
  ),
  true
);

select tests.authenticate_as('bbbbbbbb-0000-4000-8000-0000000000f1');

select is_empty(
  $$select 1 from public.replies
    where post_id = current_setting('tests.post_id')::uuid$$,
  'a non-member reads no replies'
);
select throws_ok(
  $$insert into public.replies (post_id, author_id, body)
    values (
      current_setting('tests.post_id')::uuid,
      'bbbbbbbb-0000-4000-8000-0000000000f1',
      'Drive-by'
    )$$,
  '42501',
  null,
  'a non-member cannot reply'
);

reset role;
select tests.authenticate_as('bbbbbbbb-0000-4000-8000-0000000000c2');

select throws_ok(
  $$insert into public.replies (post_id, author_id, body)
    values (
      current_setting('tests.post_id')::uuid,
      'bbbbbbbb-0000-4000-8000-0000000000c1',
      'Impersonated'
    )$$,
  '42501',
  null,
  'a member cannot reply as another user'
);
select throws_ok(
  $$insert into public.replies (post_id, author_id, body)
    values (
      current_setting('tests.post_id')::uuid,
      'bbbbbbbb-0000-4000-8000-0000000000c2',
      '   '
    )$$,
  '23514',
  null,
  'a blank reply is rejected'
);
select lives_ok(
  $$insert into public.replies (post_id, author_id, body)
    values (
      current_setting('tests.post_id')::uuid,
      'bbbbbbbb-0000-4000-8000-0000000000c2',
      'Under the comment'
    )$$,
  'a member replies on a comment'
);

reset role;
select set_config(
  'tests.reply_id',
  (
    select id::text
    from public.replies
    where post_id = current_setting('tests.post_id')::uuid
      and body = 'Under the comment'
  ),
  true
);

select tests.authenticate_as('bbbbbbbb-0000-4000-8000-0000000000c1');

select lives_ok(
  $$insert into public.replies (post_id, parent_reply_id, author_id, body)
    values (
      current_setting('tests.post_id')::uuid,
      current_setting('tests.reply_id')::uuid,
      'bbbbbbbb-0000-4000-8000-0000000000c1',
      'Under the reply'
    )$$,
  'a member replies under a reply'
);

reset role;
select set_config(
  'tests.child_id',
  (
    select id::text
    from public.replies
    where post_id = current_setting('tests.post_id')::uuid
      and body = 'Under the reply'
  ),
  true
);

select tests.authenticate_as('bbbbbbbb-0000-4000-8000-0000000000c1');

select lives_ok(
  $$insert into public.replies (post_id, parent_reply_id, author_id, body)
    values (
      current_setting('tests.post_id')::uuid,
      current_setting('tests.child_id')::uuid,
      'bbbbbbbb-0000-4000-8000-0000000000c1',
      'One level deeper'
    )$$,
  'a reply can nest more than one level'
);

reset role;
select set_config(
  'tests.grandchild_id',
  (
    select id::text
    from public.replies
    where post_id = current_setting('tests.post_id')::uuid
      and body = 'One level deeper'
  ),
  true
);

-- A second comment, so a reply cannot attach to the first thread.
select tests.authenticate_as('bbbbbbbb-0000-4000-8000-0000000000c1');

insert into public.posts
  (session_id, author_id, kind, body, start_ref, start_offset, end_ref, end_offset)
values (
  current_setting('tests.session_id')::uuid,
  'bbbbbbbb-0000-4000-8000-0000000000c1',
  'comment',
  'A second comment',
  43001002, 0, 43001002, 4
);

reset role;
select set_config(
  'tests.other_post_id',
  (
    select id::text
    from public.posts
    where session_id = current_setting('tests.session_id')::uuid
      and body = 'A second comment'
  ),
  true
);

select tests.authenticate_as('bbbbbbbb-0000-4000-8000-0000000000c2');

select throws_ok(
  $$insert into public.replies (post_id, parent_reply_id, author_id, body)
    values (
      current_setting('tests.other_post_id')::uuid,
      current_setting('tests.reply_id')::uuid,
      'bbbbbbbb-0000-4000-8000-0000000000c2',
      'Crossed threads'
    )$$,
  '23514',
  null,
  'a reply cannot nest under a reply on another comment'
);

update public.replies
set body = 'Hijacked'
where id = current_setting('tests.child_id')::uuid;

select throws_ok(
  $$update public.replies
    set author_id = 'bbbbbbbb-0000-4000-8000-0000000000c2'
    where id = current_setting('tests.child_id')::uuid$$,
  '42501',
  null,
  'an author cannot be changed'
);
select throws_ok(
  $$update public.replies
    set parent_reply_id = null
    where id = current_setting('tests.child_id')::uuid$$,
  '42501',
  null,
  'a reply cannot be moved off its parent'
);

reset role;
select is(
  (select body from public.replies where id = current_setting('tests.child_id')::uuid),
  'Under the reply',
  'a member cannot edit another member''s reply'
);

select tests.authenticate_as('bbbbbbbb-0000-4000-8000-0000000000c1');

select lives_ok(
  $$update public.replies
    set body = 'Under the reply, edited'
    where id = current_setting('tests.child_id')::uuid$$,
  'an author edits the body'
);

reset role;
select is(
  (
    select body
    from public.replies
    where id = current_setting('tests.child_id')::uuid
  ),
  'Under the reply, edited',
  'the reply body is updated'
);

select tests.authenticate_as('bbbbbbbb-0000-4000-8000-0000000000c2');

delete from public.replies
where id = current_setting('tests.child_id')::uuid;

reset role;
select is(
  (
    select count(*)::integer
    from public.replies
    where id = current_setting('tests.child_id')::uuid
  ),
  1,
  'a member cannot delete another member''s reply'
);

-- A comment with no replies is removed. A comment with replies is kept,
-- with no author and no text.
select tests.authenticate_as('bbbbbbbb-0000-4000-8000-0000000000c1');

insert into public.posts
  (session_id, author_id, kind, body, start_ref, start_offset, end_ref, end_offset)
values (
  current_setting('tests.session_id')::uuid,
  'bbbbbbbb-0000-4000-8000-0000000000c1',
  'comment',
  'Leaf comment',
  43001003, 0, 43001003, 4
);

select lives_ok(
  $$delete from public.posts
    where session_id = current_setting('tests.session_id')::uuid
      and body = 'Leaf comment'$$,
  'an author deletes a comment that has no replies'
);

reset role;
select is_empty(
  $$select 1 from public.posts
    where session_id = current_setting('tests.session_id')::uuid
      and body = 'Leaf comment'$$,
  'a comment with no replies is removed'
);

select tests.authenticate_as('bbbbbbbb-0000-4000-8000-0000000000c1');

insert into public.posts
  (session_id, author_id, kind, body, start_ref, start_offset, end_ref, end_offset)
values (
  current_setting('tests.session_id')::uuid,
  'bbbbbbbb-0000-4000-8000-0000000000c1',
  'comment',
  'Comment with a reply',
  43001004, 0, 43001004, 4
);

reset role;
select set_config(
  'tests.tombstone_post_id',
  (
    select id::text
    from public.posts
    where session_id = current_setting('tests.session_id')::uuid
      and body = 'Comment with a reply'
  ),
  true
);
update public.posts
set audio_path = 'study/session/post.m4a'
where id = current_setting('tests.tombstone_post_id')::uuid;

select tests.authenticate_as('bbbbbbbb-0000-4000-8000-0000000000c2');

insert into public.replies (post_id, author_id, body)
values (
  current_setting('tests.tombstone_post_id')::uuid,
  'bbbbbbbb-0000-4000-8000-0000000000c2',
  'Reply that keeps the comment'
);

reset role;
select tests.authenticate_as('bbbbbbbb-0000-4000-8000-0000000000c1');

select lives_ok(
  $$delete from public.posts
    where id = current_setting('tests.tombstone_post_id')::uuid$$,
  'an author deletes a comment that has replies'
);

reset role;
select is(
  (
    select body
    from public.posts
    where id = current_setting('tests.tombstone_post_id')::uuid
  ),
  '',
  'a deleted comment keeps no text'
);
select is(
  (
    select author_id
    from public.posts
    where id = current_setting('tests.tombstone_post_id')::uuid
  ),
  null,
  'a deleted comment has no author'
);
select is(
  (
    select audio_path
    from public.posts
    where id = current_setting('tests.tombstone_post_id')::uuid
  ),
  null,
  'a deleted comment clears its audio path'
);
select ok(
  (
    select deleted_at is not null
    from public.posts
    where id = current_setting('tests.tombstone_post_id')::uuid
  ),
  'a deleted comment records deleted_at'
);
select is(
  (
    select count(*)::integer
    from public.replies
    where post_id = current_setting('tests.tombstone_post_id')::uuid
  ),
  1,
  'deleting a comment keeps its replies'
);

-- Deleting a reply that has a child keeps the reply and the child.
select tests.authenticate_as('bbbbbbbb-0000-4000-8000-0000000000c2');

select lives_ok(
  $$delete from public.replies
    where id = current_setting('tests.reply_id')::uuid$$,
  'an author deletes a reply that has a child'
);

reset role;
select is(
  (select body from public.replies where id = current_setting('tests.reply_id')::uuid),
  '',
  'a deleted reply keeps no text'
);
select is(
  (
    select author_id
    from public.replies
    where id = current_setting('tests.reply_id')::uuid
  ),
  null,
  'a deleted reply has no author'
);
select isnt_empty(
  $$select 1 from public.replies
    where id = current_setting('tests.child_id')::uuid$$,
  'deleting a reply keeps the reply under it'
);

select tests.authenticate_as('bbbbbbbb-0000-4000-8000-0000000000a1');

select lives_ok(
  $$delete from public.replies
    where id = current_setting('tests.grandchild_id')::uuid$$,
  'a leader deletes a reply with nothing under it'
);

reset role;
select is_empty(
  $$select 1 from public.replies
    where id = current_setting('tests.grandchild_id')::uuid$$,
  'a reply with nothing under it is removed'
);

-- N leaves. M still reads N's name on the reply that was not tombstoned.
-- The tombstone reply above was N's top reply, so use the kept reply on the
-- deleted comment, which N still authored.
select tests.authenticate_as('bbbbbbbb-0000-4000-8000-0000000000c2');
select public.leave_study(current_setting('tests.study_id')::uuid);

select is_empty(
  $$select 1 from public.replies
    where body = 'Reply that keeps the comment'$$,
  'an author who left cannot read their reply'
);

reset role;
select tests.authenticate_as('bbbbbbbb-0000-4000-8000-0000000000c1');

select is(
  (
    select profile.display_name
    from public.replies as reply
    join public.profiles as profile on profile.id = reply.author_id
    where reply.body = 'Reply that keeps the comment'
  ),
  'replies_neighbor',
  'a member reads the display name of a reply author who left'
);

reset role;
select tests.authenticate_as_anon();

select throws_ok(
  $$select 1 from public.replies$$,
  '42501',
  null,
  'anon cannot read replies'
);

-- Deleting the session still removes the thread. Trigger depth is above 1,
-- so the tombstone does not keep the rows.
reset role;
select tests.authenticate_as('bbbbbbbb-0000-4000-8000-0000000000a1');

insert into public.sessions (study_id, title)
values (current_setting('tests.study_id')::uuid, 'Cascade Session');

reset role;
select set_config(
  'tests.cascade_id',
  (
    select id::text
    from public.sessions
    where study_id = current_setting('tests.study_id')::uuid
      and title = 'Cascade Session'
  ),
  true
);

select tests.authenticate_as('bbbbbbbb-0000-4000-8000-0000000000a1');
select public.add_passage(current_setting('tests.cascade_id')::uuid, 43001001, 43001005);
select public.publish_session(current_setting('tests.cascade_id')::uuid);

reset role;
select tests.authenticate_as('bbbbbbbb-0000-4000-8000-0000000000c1');

insert into public.posts
  (session_id, author_id, kind, body, start_ref, start_offset, end_ref, end_offset)
values (
  current_setting('tests.cascade_id')::uuid,
  'bbbbbbbb-0000-4000-8000-0000000000c1',
  'comment',
  'Cascade comment',
  43001001, 0, 43001001, 4
);

insert into public.replies (post_id, author_id, body)
select id, 'bbbbbbbb-0000-4000-8000-0000000000c1', 'Cascade reply'
from public.posts
where session_id = current_setting('tests.cascade_id')::uuid
  and body = 'Cascade comment';

reset role;
select tests.authenticate_as('bbbbbbbb-0000-4000-8000-0000000000a1');

select lives_ok(
  $$delete from public.sessions
    where id = current_setting('tests.cascade_id')::uuid$$,
  'a leader deletes a session that has replies'
);

reset role;
select is_empty(
  $$select 1 from public.posts
    where session_id = current_setting('tests.cascade_id')::uuid$$,
  'deleting a session removes its comments'
);
select is_empty(
  $$select 1 from public.replies as reply
    join public.posts as post on post.id = reply.post_id
    where post.session_id = current_setting('tests.cascade_id')::uuid$$,
  'deleting a session removes its replies'
);

select * from finish();
rollback;
