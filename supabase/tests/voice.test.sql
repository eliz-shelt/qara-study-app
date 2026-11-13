-- Voice memos: adults attach audio at the row's own path, and the voice bucket
-- follows post visibility. Decisions: docs/decisions/007-posts-model.md,
-- docs/decisions/013-voice-format.md.
begin;
select plan(22);

-- The Storage API sets this before it deletes objects. Without it a trigger
-- blocks every SQL delete before row level security runs.
select set_config('storage.allow_delete_query', 'true', true);

-- Users: L (study admin), M and N (members) are adults. T is a teen member.
-- X is an adult outside the study.
select tests.create_user(
  '0a0a0a0a-0000-4000-8000-0000000000a1',
  'voice-l@example.com',
  'voice_leader',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  '0a0a0a0a-0000-4000-8000-0000000000c1',
  'voice-m@example.com',
  'voice_member',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  '0a0a0a0a-0000-4000-8000-0000000000c2',
  'voice-n@example.com',
  'voice_neighbor',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  '0a0a0a0a-0000-4000-8000-0000000000d1',
  'voice-t@example.com',
  'voice_teen',
  ((now() at time zone 'utc')::date - interval '15 years')::date
);
select tests.create_user(
  '0a0a0a0a-0000-4000-8000-0000000000f1',
  'voice-x@example.com',
  'voice_outsider',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);

-- L creates the study and a published session on John 1:1-5. M, N, and T join.
select tests.authenticate_as('0a0a0a0a-0000-4000-8000-0000000000a1');
select set_config(
  'tests.study_id',
  public.create_study('Voice Study')::text,
  true
);

insert into public.sessions (study_id, title)
values (current_setting('tests.study_id')::uuid, 'Voice Session');

reset role;
select set_config(
  'tests.session_id',
  (
    select id::text
    from public.sessions
    where study_id = current_setting('tests.study_id')::uuid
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
select set_config(
  'tests.prefix',
  current_setting('tests.study_id') || '/' || current_setting('tests.session_id') || '/',
  true
);

select tests.authenticate_as('0a0a0a0a-0000-4000-8000-0000000000a1');
select public.add_passage(current_setting('tests.session_id')::uuid, 43001001, 43001005);
select public.publish_session(current_setting('tests.session_id')::uuid);

reset role;
select tests.authenticate_as('0a0a0a0a-0000-4000-8000-0000000000c1');
select public.join_study(current_setting('tests.code'));
reset role;
select tests.authenticate_as('0a0a0a0a-0000-4000-8000-0000000000c2');
select public.join_study(current_setting('tests.code'));
reset role;
select tests.authenticate_as('0a0a0a0a-0000-4000-8000-0000000000d1');
select public.join_study(current_setting('tests.code'));

-- M posts a voice-only comment, a private voice question, and a text comment.
reset role;
select tests.authenticate_as('0a0a0a0a-0000-4000-8000-0000000000c1');

select lives_ok(
  $$insert into public.posts
    (id, session_id, author_id, kind, body, audio_path, start_ref, start_offset, end_ref, end_offset)
    values (
      '0a0a0a0a-0000-4000-8000-000000000101',
      current_setting('tests.session_id')::uuid,
      '0a0a0a0a-0000-4000-8000-0000000000c1',
      'comment', '',
      current_setting('tests.prefix') || '0a0a0a0a-0000-4000-8000-000000000101.m4a',
      43001001, 0, 43001001, 4
    )$$,
  'an adult posts a voice-only comment at its own path'
);
select throws_ok(
  $$insert into public.posts
    (session_id, author_id, kind, body, start_ref, start_offset, end_ref, end_offset)
    values (
      current_setting('tests.session_id')::uuid,
      '0a0a0a0a-0000-4000-8000-0000000000c1',
      'comment', '',
      43001001, 0, 43001001, 4
    )$$,
  '23514',
  null,
  'a post with no text and no voice is rejected'
);
select throws_ok(
  $$insert into public.posts
    (id, session_id, author_id, kind, body, audio_path, start_ref, start_offset, end_ref, end_offset)
    values (
      '0a0a0a0a-0000-4000-8000-000000000102',
      current_setting('tests.session_id')::uuid,
      '0a0a0a0a-0000-4000-8000-0000000000c1',
      'comment', 'Elsewhere',
      'elsewhere/0a0a0a0a-0000-4000-8000-000000000102.m4a',
      43001001, 0, 43001001, 4
    )$$,
  '42501',
  null,
  'an audio path other than the row''s own path is rejected'
);
select lives_ok(
  $$insert into public.posts
    (id, session_id, author_id, kind, is_public, body, audio_path, start_ref, start_offset, end_ref, end_offset)
    values (
      '0a0a0a0a-0000-4000-8000-000000000103',
      current_setting('tests.session_id')::uuid,
      '0a0a0a0a-0000-4000-8000-0000000000c1',
      'question', false, 'Private voice question',
      current_setting('tests.prefix') || '0a0a0a0a-0000-4000-8000-000000000103.m4a',
      43001002, 0, 43001002, 4
    )$$,
  'an adult asks a private question with voice'
);
select lives_ok(
  $$insert into public.posts
    (id, session_id, author_id, kind, body, start_ref, start_offset, end_ref, end_offset)
    values (
      '0a0a0a0a-0000-4000-8000-000000000104',
      current_setting('tests.session_id')::uuid,
      '0a0a0a0a-0000-4000-8000-0000000000c1',
      'comment', 'Text only',
      43001003, 0, 43001003, 4
    )$$,
  'an adult posts a text-only comment'
);

-- M uploads the memos.
select lives_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('voice', current_setting('tests.prefix') || '0a0a0a0a-0000-4000-8000-000000000101.m4a')$$,
  'an adult member uploads a voice memo for their comment'
);
select lives_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('voice', current_setting('tests.prefix') || '0a0a0a0a-0000-4000-8000-000000000103.m4a')$$,
  'an adult member uploads a voice memo for their private question'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values (
      'voice',
      '00000000-0000-4000-8000-000000000000/' || current_setting('tests.session_id')
        || '/0a0a0a0a-0000-4000-8000-000000000104.m4a'
    )$$,
  '42501',
  null,
  'an upload under the wrong study folder is denied'
);
select is_empty(
  $$update storage.objects
    set metadata = '{}'
    where bucket_id = 'voice'
      and name = current_setting('tests.prefix') || '0a0a0a0a-0000-4000-8000-000000000101.m4a'
    returning 1$$,
  'an author cannot overwrite a voice memo'
);

-- T cannot attach or upload voice.
reset role;
select tests.authenticate_as('0a0a0a0a-0000-4000-8000-0000000000d1');

select throws_ok(
  $$insert into public.posts
    (id, session_id, author_id, kind, body, audio_path, start_ref, start_offset, end_ref, end_offset)
    values (
      '0a0a0a0a-0000-4000-8000-000000000201',
      current_setting('tests.session_id')::uuid,
      '0a0a0a0a-0000-4000-8000-0000000000d1',
      'comment', 'Teen voice',
      current_setting('tests.prefix') || '0a0a0a0a-0000-4000-8000-000000000201.m4a',
      43001001, 0, 43001001, 4
    )$$,
  '42501',
  null,
  'a teen cannot attach a voice memo'
);

insert into public.posts
  (id, session_id, author_id, kind, body, start_ref, start_offset, end_ref, end_offset)
values (
  '0a0a0a0a-0000-4000-8000-000000000202',
  current_setting('tests.session_id')::uuid,
  '0a0a0a0a-0000-4000-8000-0000000000d1',
  'comment', 'Teen text',
  43001001, 0, 43001001, 4
);

select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('voice', current_setting('tests.prefix') || '0a0a0a0a-0000-4000-8000-000000000202.m4a')$$,
  '42501',
  null,
  'a teen cannot upload a voice memo'
);

-- N reads public audio only, and cannot upload or delete for M.
reset role;
select tests.authenticate_as('0a0a0a0a-0000-4000-8000-0000000000c2');

select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('voice', current_setting('tests.prefix') || '0a0a0a0a-0000-4000-8000-000000000104.m4a')$$,
  '42501',
  null,
  'a member cannot upload voice for another member''s post'
);
select isnt_empty(
  $$select 1 from storage.objects
    where bucket_id = 'voice'
      and name = current_setting('tests.prefix') || '0a0a0a0a-0000-4000-8000-000000000101.m4a'$$,
  'a member reads the voice memo on a public comment'
);
select is_empty(
  $$select 1 from storage.objects
    where bucket_id = 'voice'
      and name = current_setting('tests.prefix') || '0a0a0a0a-0000-4000-8000-000000000103.m4a'$$,
  'a member cannot read the voice memo on another member''s private question'
);
select is_empty(
  $$delete from storage.objects
    where bucket_id = 'voice'
      and name = current_setting('tests.prefix') || '0a0a0a0a-0000-4000-8000-000000000101.m4a'
    returning 1$$,
  'a member cannot delete another member''s voice memo'
);
select throws_ok(
  $$insert into public.replies (id, post_id, author_id, body)
    values (
      '0a0a0a0a-0000-4000-8000-000000000101',
      '0a0a0a0a-0000-4000-8000-000000000101',
      '0a0a0a0a-0000-4000-8000-0000000000c2',
      'Same id'
    )$$,
  '23505',
  null,
  'a reply cannot reuse a post id'
);
select lives_ok(
  $$insert into public.replies (id, post_id, author_id, body, audio_path)
    values (
      '0a0a0a0a-0000-4000-8000-000000000301',
      '0a0a0a0a-0000-4000-8000-000000000104',
      '0a0a0a0a-0000-4000-8000-0000000000c2',
      '',
      current_setting('tests.prefix') || '0a0a0a0a-0000-4000-8000-000000000301.m4a'
    )$$,
  'an adult replies with voice to a text comment'
);
select lives_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('voice', current_setting('tests.prefix') || '0a0a0a0a-0000-4000-8000-000000000301.m4a')$$,
  'an adult uploads a voice memo for their reply'
);

-- X reads nothing.
reset role;
select tests.authenticate_as('0a0a0a0a-0000-4000-8000-0000000000f1');

select is_empty(
  $$select 1 from storage.objects where bucket_id = 'voice'$$,
  'a non-member cannot read voice memos'
);

-- L reads the private question's audio and deletes a member's memo.
reset role;
select tests.authenticate_as('0a0a0a0a-0000-4000-8000-0000000000a1');

select isnt_empty(
  $$select 1 from storage.objects
    where bucket_id = 'voice'
      and name = current_setting('tests.prefix') || '0a0a0a0a-0000-4000-8000-000000000103.m4a'$$,
  'a leader reads the voice memo on a private question'
);
select isnt_empty(
  $$delete from storage.objects
    where bucket_id = 'voice'
      and name = current_setting('tests.prefix') || '0a0a0a0a-0000-4000-8000-000000000101.m4a'
    returning 1$$,
  'a leader deletes a member''s voice memo'
);

reset role;
select ok(
  (
    select not public
      and file_size_limit = 3145728
      and allowed_mime_types = array['audio/mp4']
    from storage.buckets
    where id = 'voice'
  ),
  'the voice bucket is private, accepts only audio/mp4, and caps files at 3 MiB'
);

select * from finish();
rollback;
