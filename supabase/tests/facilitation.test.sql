-- Facilitation summary: leaders only, no reaction identity.
-- Decisions: docs/decisions/008-reaction-counts.md, docs/decisions/009-deletion-semantics.md.
begin;
select plan(12);

-- Users: L (study admin), M (posts), N (reactions only), Q (silent),
-- D (private question, then removed), and X (outsider) are adults.
select tests.create_user(
  'eeeeeeee-0000-4000-8000-0000000000a1',
  'facilitation-l@example.com',
  'facilitation_leader',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'eeeeeeee-0000-4000-8000-0000000000c1',
  'facilitation-m@example.com',
  'facilitation_member',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'eeeeeeee-0000-4000-8000-0000000000c2',
  'facilitation-n@example.com',
  'facilitation_reactor',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'eeeeeeee-0000-4000-8000-0000000000c3',
  'facilitation-q@example.com',
  'facilitation_quiet',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'eeeeeeee-0000-4000-8000-0000000000c4',
  'facilitation-d@example.com',
  'facilitation_departed',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'eeeeeeee-0000-4000-8000-0000000000f1',
  'facilitation-x@example.com',
  'facilitation_outsider',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);

select results_eq(
  $$select pg_get_function_result(p.oid)
    from pg_proc as p
    join pg_namespace as n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'facilitation_summary'$$,
  $$values ('jsonb'::text)$$,
  'facilitation_summary returns one jsonb payload'
);

-- L creates the study and a published session on John 1:1-5. The others join.
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000a1');
select set_config(
  'tests.study_id',
  public.create_study('Facilitation Study')::text,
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

select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000a1');
select public.add_passage(current_setting('tests.session_id')::uuid, 43001001, 43001005);
select public.publish_session(current_setting('tests.session_id')::uuid);

reset role;
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000c1');
select public.join_study(current_setting('tests.code'));
reset role;
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000c2');
select public.join_study(current_setting('tests.code'));
reset role;
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000c3');
select public.join_study(current_setting('tests.code'));
reset role;
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000c4');
select public.join_study(current_setting('tests.code'));

-- M comments and asks. The comment on John 1:2-3 covers both verses.
-- N only reacts. D asks a private question and is then removed.
reset role;
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000c1');

insert into public.posts
  (session_id, author_id, kind, body, start_ref, start_offset, end_ref, end_offset)
values
  (
    current_setting('tests.session_id')::uuid,
    'eeeeeeee-0000-4000-8000-0000000000c1',
    'comment', 'In the beginning',
    43001001, 0, 43001001, 4
  ),
  (
    current_setting('tests.session_id')::uuid,
    'eeeeeeee-0000-4000-8000-0000000000c1',
    'comment', 'The light',
    43001002, 0, 43001003, 4
  );

insert into public.posts
  (id, session_id, author_id, kind, body, audio_path, start_ref, start_offset, end_ref, end_offset)
values (
  'eeeeeeee-0000-4000-8000-000000000101',
  current_setting('tests.session_id')::uuid,
  'eeeeeeee-0000-4000-8000-0000000000c1',
  'comment',
  '',
  current_setting('tests.study_id') || '/' || current_setting('tests.session_id')
    || '/eeeeeeee-0000-4000-8000-000000000101.m4a',
  43001001, 0, 43001001, 4
);

insert into public.posts
  (session_id, author_id, kind, is_public, body, start_ref, start_offset, end_ref, end_offset)
values
  (
    current_setting('tests.session_id')::uuid,
    'eeeeeeee-0000-4000-8000-0000000000c1',
    'question', true, 'Who is the Word?',
    43001001, 0, 43001001, 4
  ),
  (
    current_setting('tests.session_id')::uuid,
    'eeeeeeee-0000-4000-8000-0000000000c1',
    'question', false, 'Private worry',
    43001003, 0, 43001003, 4
  );

insert into public.reactions (session_id, verse_ref, user_id, type)
values (
  current_setting('tests.session_id')::uuid,
  43001001,
  'eeeeeeee-0000-4000-8000-0000000000c1',
  'confused'
);

reset role;
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000c2');

insert into public.reactions (session_id, verse_ref, user_id, type)
values
  (
    current_setting('tests.session_id')::uuid,
    43001001,
    'eeeeeeee-0000-4000-8000-0000000000c2',
    'happy'
  ),
  (
    current_setting('tests.session_id')::uuid,
    43001005,
    'eeeeeeee-0000-4000-8000-0000000000c2',
    'sad'
  );

reset role;
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000c4');

insert into public.posts
  (session_id, author_id, kind, is_public, body, start_ref, start_offset, end_ref, end_offset)
values (
  current_setting('tests.session_id')::uuid,
  'eeeeeeee-0000-4000-8000-0000000000c4',
  'question', false, 'I am leaving',
  43001004, 0, 43001004, 4
);

reset role;
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000a1');
select public.remove_member(
  current_setting('tests.study_id')::uuid,
  'eeeeeeee-0000-4000-8000-0000000000c4'
);

-- A member, an outsider, and a signed-out caller cannot read the summary.
reset role;
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000c1');

select throws_ok(
  $$select public.facilitation_summary(current_setting('tests.session_id')::uuid)$$,
  'P0002',
  'session_not_found',
  'a member cannot read the facilitation summary'
);

reset role;
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000f1');

select throws_ok(
  $$select public.facilitation_summary(current_setting('tests.session_id')::uuid)$$,
  'P0002',
  'session_not_found',
  'an outsider cannot read the facilitation summary'
);

reset role;
select tests.authenticate_as_anon();

select throws_ok(
  $$select public.facilitation_summary(current_setting('tests.session_id')::uuid)$$,
  '42501',
  null,
  'a signed-out caller cannot read the facilitation summary'
);

reset role;
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000a1');
select set_config(
  'tests.summary',
  public.facilitation_summary(current_setting('tests.session_id')::uuid)::text,
  true
);

select is(
  current_setting('tests.summary')::jsonb -> 'verses',
  $json$[
    {
      "verse_ref": 43001001,
      "comment_count": 2,
      "question_count": 1,
      "reaction_count": 2,
      "reactions": [
        {"type": "confused", "count": 1},
        {"type": "happy", "count": 1}
      ]
    },
    {
      "verse_ref": 43001002,
      "comment_count": 1,
      "question_count": 0,
      "reaction_count": 0,
      "reactions": []
    },
    {
      "verse_ref": 43001003,
      "comment_count": 1,
      "question_count": 0,
      "reaction_count": 0,
      "reactions": []
    },
    {
      "verse_ref": 43001005,
      "comment_count": 0,
      "question_count": 0,
      "reaction_count": 1,
      "reactions": [
        {"type": "sad", "count": 1}
      ]
    },
    {
      "verse_ref": 43001004,
      "comment_count": 0,
      "question_count": 0,
      "reaction_count": 0,
      "reactions": []
    }
  ]$json$::jsonb,
  'verses are ordered by interaction, with a count for each kind'
);

select ok(
  (
    select coalesce(
      bool_and(
        reaction = jsonb_build_object(
          'type', reaction ->> 'type',
          'count', reaction -> 'count'
        )
      ),
      true
    )
    from jsonb_array_elements(current_setting('tests.summary')::jsonb -> 'verses') as verse,
      jsonb_array_elements(verse -> 'reactions') as reaction
  ),
  'each reaction total is only a type and a count'
);

select is(
  (
    select jsonb_agg(
      jsonb_build_object(
        'verse_ref', (item ->> 'verse_ref')::integer,
        'bodies', (
          select jsonb_agg(post ->> 'body' order by post ->> 'body')
          from jsonb_array_elements(item -> 'posts') as post
        )
      )
      order by (item ->> 'verse_ref')::integer
    )
    from jsonb_array_elements(
      current_setting('tests.summary')::jsonb -> 'public_items'
    ) as item
  ),
  $json$[
    {"verse_ref": 43001001, "bodies": ["", "In the beginning", "Who is the Word?"]},
    {"verse_ref": 43001002, "bodies": ["The light"]}
  ]$json$::jsonb,
  'public comments and questions are grouped by their starting verse'
);

select is(
  (
    select post -> 'voice'
    from jsonb_array_elements(
      current_setting('tests.summary')::jsonb -> 'public_items'
    ) as item,
      jsonb_array_elements(item -> 'posts') as post
    where post ->> 'body' = ''
  ),
  'true'::jsonb,
  'a voice-only comment is marked as voice and the summary still loads'
);

select is(
  (
    select jsonb_agg(
      jsonb_build_object(
        'body', item ->> 'body',
        'display_name', item ->> 'display_name',
        'active', (item ->> 'active')::boolean
      )
      order by item ->> 'body'
    )
    from jsonb_array_elements(
      current_setting('tests.summary')::jsonb -> 'private_questions'
    ) as item
  ),
  $json$[
    {
      "body": "I am leaving",
      "display_name": "facilitation_departed",
      "active": false
    },
    {
      "body": "Private worry",
      "display_name": "facilitation_member",
      "active": true
    }
  ]$json$::jsonb,
  'a private question is active only while its asker is a member'
);

select is(
  (
    select jsonb_agg(member ->> 'display_name' order by member ->> 'display_name')
    from jsonb_array_elements(
      current_setting('tests.summary')::jsonb -> 'members_with_posts'
    ) as member
  ),
  '["facilitation_member"]'::jsonb,
  'members with posts are those who commented or asked a question'
);

select is(
  (
    select jsonb_agg(member ->> 'display_name' order by member ->> 'display_name')
    from jsonb_array_elements(
      current_setting('tests.summary')::jsonb -> 'members_without_posts'
    ) as member
  ),
  '["facilitation_leader", "facilitation_quiet", "facilitation_reactor"]'::jsonb,
  'a member who only reacted is listed with members who have not posted'
);

-- Deleting the account sets author_id null. The question stays, unnamed.
reset role;
update public.posts
set author_id = null
where body = 'I am leaving';

select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000a1');

select is(
  (
    select jsonb_build_object(
      'body', item ->> 'body',
      'display_name', item ->> 'display_name',
      'user_id', item -> 'user_id',
      'active', (item ->> 'active')::boolean
    )
    from jsonb_array_elements(
      public.facilitation_summary(current_setting('tests.session_id')::uuid)
        -> 'private_questions'
    ) as item
    where item ->> 'body' = 'I am leaving'
  ),
  $json${
    "body": "I am leaving",
    "display_name": "Former member",
    "user_id": null,
    "active": false
  }$json$::jsonb,
  'a private question with no account shows Former member and is not active'
);

select * from finish();
rollback;
