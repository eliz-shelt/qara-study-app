-- Comments: membership-scoped reads and writes, verse-ref anchors, and
-- authors who leave or delete their account.
-- Decisions: docs/decisions/007-posts-model.md, docs/decisions/009-deletion-semantics.md
begin;
select plan(46);

-- Users: L (study admin), M and N (members), and X (outsider) are adults.
select tests.create_user(
  'abcdabcd-0000-4000-8000-0000000000a1',
  'posts-l@example.com',
  'posts_leader',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'abcdabcd-0000-4000-8000-0000000000c1',
  'posts-m@example.com',
  'posts_member',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'abcdabcd-0000-4000-8000-0000000000c2',
  'posts-n@example.com',
  'posts_neighbor',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'abcdabcd-0000-4000-8000-0000000000f1',
  'posts-x@example.com',
  'posts_outsider',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);

-- L creates the study, a published session on John 1:1-5 and 1:10-12, and a
-- draft on John 1:1-5. M and N join.
select tests.authenticate_as('abcdabcd-0000-4000-8000-0000000000a1');
select set_config('tests.study_id', public.create_study('Posts Study')::text, true);

insert into public.sessions (study_id, title)
values
  (current_setting('tests.study_id')::uuid, 'Published Session'),
  (current_setting('tests.study_id')::uuid, 'Draft Session');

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
  'tests.draft_id',
  (
    select id::text
    from public.sessions
    where study_id = current_setting('tests.study_id')::uuid
      and title = 'Draft Session'
  ),
  true
);
select set_config(
  'tests.code',
  (select code from public.invites where study_id = current_setting('tests.study_id')::uuid),
  true
);

select tests.authenticate_as('abcdabcd-0000-4000-8000-0000000000a1');
select set_config(
  'tests.passage_id',
  public.add_passage(current_setting('tests.session_id')::uuid, 43001001, 43001005)::text,
  true
);
select public.add_passage(current_setting('tests.session_id')::uuid, 43001010, 43001012);
select public.add_passage(current_setting('tests.draft_id')::uuid, 43001001, 43001005);
select public.publish_session(current_setting('tests.session_id')::uuid);

reset role;
select tests.authenticate_as('abcdabcd-0000-4000-8000-0000000000c1');
select public.join_study(current_setting('tests.code'));
reset role;
select tests.authenticate_as('abcdabcd-0000-4000-8000-0000000000c2');
select public.join_study(current_setting('tests.code'));

-- M comments on "In the beginning" in John 1:1.
reset role;
select tests.authenticate_as('abcdabcd-0000-4000-8000-0000000000c1');

select lives_ok(
  $$with inserted as (
      insert into public.posts
        (session_id, author_id, kind, body, start_ref, start_offset, end_ref, end_offset)
      values (
        current_setting('tests.session_id')::uuid,
        'abcdabcd-0000-4000-8000-0000000000c1',
        'comment',
        'What beginning is this?',
        43001001, 0, 43001001, 16
      )
      returning id
    )
    select id from inserted$$,
  'a member comments on a published session and reads it back'
);
select lives_ok(
  $$insert into public.posts
      (session_id, author_id, kind, body, start_ref, start_offset, end_ref, end_offset)
    values (
      current_setting('tests.session_id')::uuid,
      'abcdabcd-0000-4000-8000-0000000000c1',
      'comment',
      'Light across verses',
      43001004, 0, 43001005, 10
    )$$,
  'a member comments on a span that crosses verses'
);
select throws_ok(
  $$insert into public.posts
      (session_id, author_id, kind, body, start_ref, start_offset, end_ref, end_offset)
    values (
      current_setting('tests.session_id')::uuid,
      'abcdabcd-0000-4000-8000-0000000000c2',
      'comment',
      'Impersonated',
      43001001, 0, 43001001, 2
    )$$,
  '42501',
  null,
  'a member cannot comment as another user'
);
select throws_ok(
  $$insert into public.posts
      (session_id, author_id, kind, body, start_ref, start_offset, end_ref, end_offset)
    values (
      current_setting('tests.draft_id')::uuid,
      'abcdabcd-0000-4000-8000-0000000000c1',
      'comment',
      'On a draft',
      43001001, 0, 43001001, 2
    )$$,
  '42501',
  null,
  'a member cannot comment on a draft session'
);
select throws_ok(
  $$insert into public.posts
      (session_id, author_id, kind, body, start_ref, start_offset, end_ref, end_offset)
    values (
      current_setting('tests.session_id')::uuid,
      'abcdabcd-0000-4000-8000-0000000000c1',
      'comment',
      'Past the passage',
      43001005, 0, 43001006, 3
    )$$,
  '42501',
  null,
  'a member cannot comment with an end ref outside the session'
);
select throws_ok(
  $$insert into public.posts
      (session_id, author_id, kind, body, start_ref, start_offset, end_ref, end_offset)
    values (
      current_setting('tests.session_id')::uuid,
      'abcdabcd-0000-4000-8000-0000000000c1',
      'comment',
      'From the gap between passages',
      43001008, 0, 43001010, 2
    )$$,
  '42501',
  null,
  'a member cannot comment with a start ref outside the session'
);
select throws_ok(
  $$insert into public.posts
      (session_id, author_id, kind, body, start_ref, start_offset, end_ref, end_offset)
    values (
      current_setting('tests.session_id')::uuid,
      'abcdabcd-0000-4000-8000-0000000000c1',
      'question',
      'Not yet',
      43001001, 0, 43001001, 2
    )$$,
  '42501',
  null,
  'a member cannot post a question yet'
);
select throws_ok(
  $$insert into public.posts
      (session_id, author_id, kind, is_public, body, start_ref, start_offset, end_ref, end_offset)
    values (
      current_setting('tests.session_id')::uuid,
      'abcdabcd-0000-4000-8000-0000000000c1',
      'comment',
      false,
      'Hidden',
      43001001, 0, 43001001, 2
    )$$,
  '42501',
  null,
  'a member cannot set is_public'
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

-- Database rules, checked as the test runner.
select throws_ok(
  $$insert into public.posts
      (session_id, author_id, kind, is_public, body, start_ref, start_offset, end_ref, end_offset)
    values (
      current_setting('tests.session_id')::uuid,
      'abcdabcd-0000-4000-8000-0000000000c1',
      'comment',
      false,
      'Private comment',
      43001001, 0, 43001001, 2
    )$$,
  '23514',
  null,
  'a private comment is rejected by the CHECK'
);
select throws_ok(
  $$insert into public.posts
      (session_id, author_id, kind, body, start_ref, start_offset, end_ref, end_offset)
    values (
      current_setting('tests.session_id')::uuid,
      'abcdabcd-0000-4000-8000-0000000000c1',
      'comment',
      'Two books',
      43021025, 0, 44001001, 2
    )$$,
  '23514',
  null,
  'an anchor that spans two books is rejected'
);
select throws_ok(
  $$insert into public.posts
      (session_id, author_id, kind, body, start_ref, start_offset, end_ref, end_offset)
    values (
      current_setting('tests.session_id')::uuid,
      'abcdabcd-0000-4000-8000-0000000000c1',
      'comment',
      'Backwards',
      43001001, 10, 43001001, 4
    )$$,
  '23514',
  null,
  'an anchor that ends before it starts is rejected'
);
select throws_ok(
  $$insert into public.posts
      (session_id, author_id, kind, body, start_ref, start_offset, end_ref, end_offset)
    values (
      current_setting('tests.session_id')::uuid,
      'abcdabcd-0000-4000-8000-0000000000c1',
      'comment',
      'Negative',
      43001001, -1, 43001001, 4
    )$$,
  '23514',
  null,
  'a negative offset is rejected'
);
select throws_ok(
  $$insert into public.posts
      (session_id, author_id, kind, body, start_ref, start_offset, end_ref, end_offset)
    values (
      current_setting('tests.session_id')::uuid,
      'abcdabcd-0000-4000-8000-0000000000c1',
      'comment',
      '   ',
      43001001, 0, 43001001, 4
    )$$,
  '23514',
  null,
  'a blank body is rejected'
);

-- The author edits the body only.
update public.posts
set updated_at = now() - interval '1 hour'
where id = current_setting('tests.post_id')::uuid;

select tests.authenticate_as('abcdabcd-0000-4000-8000-0000000000c1');

select lives_ok(
  $$update public.posts set body = 'Which beginning is this?'
    where id = current_setting('tests.post_id')::uuid$$,
  'an author edits the body'
);
select throws_ok(
  $$update public.posts set kind = 'question'
    where id = current_setting('tests.post_id')::uuid$$,
  '42501',
  null,
  'an author cannot change kind'
);
select throws_ok(
  $$update public.posts set is_public = false
    where id = current_setting('tests.post_id')::uuid$$,
  '42501',
  null,
  'an author cannot change is_public yet'
);
select throws_ok(
  $$update public.posts set start_ref = 43001002, end_ref = 43001002
    where id = current_setting('tests.post_id')::uuid$$,
  '42501',
  null,
  'an author cannot move the anchor'
);
select throws_ok(
  $$update public.posts set author_id = 'abcdabcd-0000-4000-8000-0000000000c2'
    where id = current_setting('tests.post_id')::uuid$$,
  '42501',
  null,
  'an author cannot change authorship'
);

reset role;
select is(
  (select body from public.posts where id = current_setting('tests.post_id')::uuid),
  'Which beginning is this?',
  'the body is updated'
);
select is(
  (select updated_at from public.posts where id = current_setting('tests.post_id')::uuid),
  now(),
  'editing sets updated_at'
);

-- Another member reads the post but cannot change it.
select tests.authenticate_as('abcdabcd-0000-4000-8000-0000000000c2');

select isnt_empty(
  $$select 1 from public.posts where id = current_setting('tests.post_id')::uuid$$,
  'a member reads another member''s comment'
);
select is(
  private.can_read_post(current_setting('tests.post_id')::uuid),
  true,
  'can_read_post is true for a member'
);

update public.posts set body = 'Hijacked'
where id = current_setting('tests.post_id')::uuid;
delete from public.posts where id = current_setting('tests.post_id')::uuid;

reset role;
select is(
  (select body from public.posts where id = current_setting('tests.post_id')::uuid),
  'Which beginning is this?',
  'a member cannot edit another member''s comment'
);

-- N posts twice: N deletes one, and the leader deletes the other.
select tests.authenticate_as('abcdabcd-0000-4000-8000-0000000000c2');

insert into public.posts
  (session_id, author_id, kind, body, start_ref, start_offset, end_ref, end_offset)
values
  (current_setting('tests.session_id')::uuid, 'abcdabcd-0000-4000-8000-0000000000c2',
   'comment', 'Mine to remove', 43001002, 0, 43001002, 4),
  (current_setting('tests.session_id')::uuid, 'abcdabcd-0000-4000-8000-0000000000c2',
   'comment', 'Leader removes this', 43001003, 0, 43001003, 4);

select lives_ok(
  $$delete from public.posts
    where session_id = current_setting('tests.session_id')::uuid
      and body = 'Mine to remove'$$,
  'an author deletes their comment'
);

reset role;
select is_empty(
  $$select 1 from public.posts
    where session_id = current_setting('tests.session_id')::uuid
      and body = 'Mine to remove'$$,
  'the author''s comment is gone'
);
select is(
  (select count(*)::integer from public.posts where id = current_setting('tests.post_id')::uuid),
  1,
  'a member cannot delete another member''s comment'
);

select tests.authenticate_as('abcdabcd-0000-4000-8000-0000000000a1');
select lives_ok(
  $$delete from public.posts
    where session_id = current_setting('tests.session_id')::uuid
      and body = 'Leader removes this'$$,
  'a leader deletes a member''s comment'
);

reset role;
select is_empty(
  $$select 1 from public.posts
    where session_id = current_setting('tests.session_id')::uuid
      and body = 'Leader removes this'$$,
  'the leader removed the comment'
);

-- An outsider reads nothing and cannot post.
select tests.authenticate_as('abcdabcd-0000-4000-8000-0000000000f1');

select is_empty(
  $$select 1 from public.posts where session_id = current_setting('tests.session_id')::uuid$$,
  'a non-member reads no posts'
);
select is(
  private.can_read_post(current_setting('tests.post_id')::uuid),
  false,
  'can_read_post is false for a non-member'
);
select is_empty(
  $$select 1 from public.profiles where id = 'abcdabcd-0000-4000-8000-0000000000c1'$$,
  'a non-member cannot read a post author''s profile'
);
select throws_ok(
  $$insert into public.posts
      (session_id, author_id, kind, body, start_ref, start_offset, end_ref, end_offset)
    values (
      current_setting('tests.session_id')::uuid,
      'abcdabcd-0000-4000-8000-0000000000f1',
      'comment',
      'Drive-by',
      43001001, 0, 43001001, 2
    )$$,
  '42501',
  null,
  'a non-member cannot comment'
);

-- Signed-out callers cannot touch posts.
reset role;
select tests.authenticate_as_anon();

select throws_ok(
  $$select 1 from public.posts$$,
  '42501',
  null,
  'anon cannot read posts'
);
select throws_ok(
  $$insert into public.posts
      (session_id, author_id, kind, body, start_ref, start_offset, end_ref, end_offset)
    values (
      current_setting('tests.session_id')::uuid,
      null,
      'comment',
      'Anonymous',
      43001001, 0, 43001001, 2
    )$$,
  '42501',
  null,
  'anon cannot comment'
);

-- Removing the passage unanchors the post; adding it back re-anchors it.
reset role;
select tests.authenticate_as('abcdabcd-0000-4000-8000-0000000000a1');

select lives_ok(
  $$delete from public.passages where id = current_setting('tests.passage_id')::uuid$$,
  'a leader removes the passage under a comment'
);

reset role;
select tests.authenticate_as('abcdabcd-0000-4000-8000-0000000000c2');

select isnt_empty(
  $$select 1 from public.posts where id = current_setting('tests.post_id')::uuid$$,
  'a comment survives removing its passage'
);
select is(
  private.session_covers(current_setting('tests.session_id')::uuid, 43001001),
  false,
  'the comment is unanchored after its passage is removed'
);

reset role;
select tests.authenticate_as('abcdabcd-0000-4000-8000-0000000000a1');
select public.add_passage(current_setting('tests.session_id')::uuid, 43001001, 43001005);

reset role;
select tests.authenticate_as('abcdabcd-0000-4000-8000-0000000000c2');
select is(
  private.session_covers(current_setting('tests.session_id')::uuid, 43001001),
  true,
  'the comment is anchored again after the passage returns'
);

-- M leaves. Others still read the post and M's name; M loses access.
reset role;
select tests.authenticate_as('abcdabcd-0000-4000-8000-0000000000c1');
select public.leave_study(current_setting('tests.study_id')::uuid);

select is_empty(
  $$select 1 from public.posts where id = current_setting('tests.post_id')::uuid$$,
  'an author who left cannot read their comment'
);

update public.posts set body = 'Edited after leaving'
where id = current_setting('tests.post_id')::uuid;
delete from public.posts where id = current_setting('tests.post_id')::uuid;

reset role;
select is(
  (select body from public.posts where id = current_setting('tests.post_id')::uuid),
  'Which beginning is this?',
  'an author who left cannot edit or delete their comment'
);

select tests.authenticate_as('abcdabcd-0000-4000-8000-0000000000c2');

select isnt_empty(
  $$select 1 from public.posts where id = current_setting('tests.post_id')::uuid$$,
  'a member reads a comment whose author left'
);
select is(
  (select profile.display_name
   from public.posts as post
   join public.profiles as profile on profile.id = post.author_id
   where post.id = current_setting('tests.post_id')::uuid),
  'posts_member',
  'a member reads the display name of an author who left'
);

-- Deleting M's account keeps the post with no author.
reset role;
delete from auth.users where id = 'abcdabcd-0000-4000-8000-0000000000c1';

select is(
  (select author_id from public.posts where id = current_setting('tests.post_id')::uuid),
  null,
  'deleting the author''s account clears author_id'
);

select tests.authenticate_as('abcdabcd-0000-4000-8000-0000000000c2');
select isnt_empty(
  $$select 1 from public.posts where id = current_setting('tests.post_id')::uuid$$,
  'a member reads a comment whose author deleted their account'
);
select is(
  (select count(*)::integer
   from public.posts
   where session_id = current_setting('tests.session_id')::uuid),
  2,
  'both of the deleted author''s comments remain'
);

-- Deleting the session cascades to its posts.
reset role;
delete from public.sessions where id = current_setting('tests.session_id')::uuid;
select is_empty(
  $$select 1 from public.posts where session_id = current_setting('tests.session_id')::uuid$$,
  'deleting a session deletes its posts'
);

select * from finish();
rollback;
