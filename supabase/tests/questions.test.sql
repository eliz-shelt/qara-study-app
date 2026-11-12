-- Questions: public or private, with private ones visible only to the asker
-- and the study's leaders. Decision: docs/decisions/007-posts-model.md.
begin;
select plan(13);

-- Users: L (study admin), M and N (members) are adults.
select tests.create_user(
  'cccccccc-0000-4000-8000-0000000000a1',
  'questions-l@example.com',
  'questions_leader',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'cccccccc-0000-4000-8000-0000000000c1',
  'questions-m@example.com',
  'questions_member',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'cccccccc-0000-4000-8000-0000000000c2',
  'questions-n@example.com',
  'questions_neighbor',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);

-- L creates the study and a published session on John 1:1-5. M and N join.
select tests.authenticate_as('cccccccc-0000-4000-8000-0000000000a1');
select set_config(
  'tests.study_id',
  public.create_study('Questions Study')::text,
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

select tests.authenticate_as('cccccccc-0000-4000-8000-0000000000a1');
select public.add_passage(current_setting('tests.session_id')::uuid, 43001001, 43001005);
select public.publish_session(current_setting('tests.session_id')::uuid);

reset role;
select tests.authenticate_as('cccccccc-0000-4000-8000-0000000000c1');
select public.join_study(current_setting('tests.code'));
reset role;
select tests.authenticate_as('cccccccc-0000-4000-8000-0000000000c2');
select public.join_study(current_setting('tests.code'));

-- M asks one public and one private question.
reset role;
select tests.authenticate_as('cccccccc-0000-4000-8000-0000000000c1');

select lives_ok(
  $$insert into public.posts
    (session_id, author_id, kind, is_public, body, start_ref, start_offset, end_ref, end_offset)
    values (
      current_setting('tests.session_id')::uuid,
      'cccccccc-0000-4000-8000-0000000000c1',
      'question', true, 'Public question',
      43001001, 0, 43001001, 4
    )$$,
  'a member asks a public question'
);
select lives_ok(
  $$insert into public.posts
    (session_id, author_id, kind, is_public, body, start_ref, start_offset, end_ref, end_offset)
    values (
      current_setting('tests.session_id')::uuid,
      'cccccccc-0000-4000-8000-0000000000c1',
      'question', false, 'Private question',
      43001002, 0, 43001002, 4
    )$$,
  'a member asks a private question'
);

reset role;
select set_config(
  'tests.private_id',
  (select id::text from public.posts where body = 'Private question'),
  true
);
select set_config(
  'tests.public_id',
  (select id::text from public.posts where body = 'Public question'),
  true
);

-- The asker reads and replies to the private question.
select tests.authenticate_as('cccccccc-0000-4000-8000-0000000000c1');

select isnt_empty(
  $$select 1 from public.posts where id = current_setting('tests.private_id')::uuid$$,
  'the asker reads their private question'
);

-- Another member sees neither the question nor its replies.
reset role;
select tests.authenticate_as('cccccccc-0000-4000-8000-0000000000a1');

select lives_ok(
  $$insert into public.replies (post_id, author_id, body)
    values (
      current_setting('tests.private_id')::uuid,
      'cccccccc-0000-4000-8000-0000000000a1',
      'Leader answer'
    )$$,
  'a leader reads the private question and replies to it'
);

reset role;
select tests.authenticate_as('cccccccc-0000-4000-8000-0000000000c2');

select is_empty(
  $$select 1 from public.posts where id = current_setting('tests.private_id')::uuid$$,
  'another member cannot read a private question'
);
select is_empty(
  $$select 1 from public.replies where post_id = current_setting('tests.private_id')::uuid$$,
  'another member cannot read replies to a private question'
);
select throws_ok(
  $$insert into public.replies (post_id, author_id, body)
    values (
      current_setting('tests.private_id')::uuid,
      'cccccccc-0000-4000-8000-0000000000c2',
      'Sneaky'
    )$$,
  '42501',
  null,
  'another member cannot reply to a private question'
);
select isnt_empty(
  $$select 1 from public.posts where id = current_setting('tests.public_id')::uuid$$,
  'another member reads a public question'
);

-- The asker can make a private question public, but not the reverse.
reset role;
select tests.authenticate_as('cccccccc-0000-4000-8000-0000000000c1');

select throws_ok(
  $$update public.posts set is_public = false
    where id = current_setting('tests.public_id')::uuid$$,
  '23514',
  null,
  'a public question cannot become private'
);
select lives_ok(
  $$update public.posts set is_public = true
    where id = current_setting('tests.private_id')::uuid$$,
  'a private question becomes public'
);

reset role;
select tests.authenticate_as('cccccccc-0000-4000-8000-0000000000c2');

select isnt_empty(
  $$select 1 from public.posts where id = current_setting('tests.private_id')::uuid$$,
  'other members read a question once it is public'
);

-- A private comment is still rejected, and kind never changes.
reset role;
select tests.authenticate_as('cccccccc-0000-4000-8000-0000000000c1');

select throws_ok(
  $$insert into public.posts
    (session_id, author_id, kind, is_public, body, start_ref, start_offset, end_ref, end_offset)
    values (
      current_setting('tests.session_id')::uuid,
      'cccccccc-0000-4000-8000-0000000000c1',
      'comment', false, 'Private comment',
      43001003, 0, 43001003, 4
    )$$,
  '23514',
  null,
  'a private comment is rejected'
);
select throws_ok(
  $$update public.posts set kind = 'comment'
    where id = current_setting('tests.public_id')::uuid$$,
  '42501',
  null,
  'a post kind cannot change'
);

select * from finish();
rollback;
