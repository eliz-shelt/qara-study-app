-- Shared discussion plans: one file per published session, readable by every
-- leader of that study and by nobody else.
begin;
select plan(20);

select set_config('storage.allow_delete_query', 'true', true);

select tests.create_user(
  'd1d1d1d1-0000-4000-8000-0000000000a1',
  'plan-leader-a@example.com',
  'plan_leader_a',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'd1d1d1d1-0000-4000-8000-0000000000b1',
  'plan-leader-b@example.com',
  'plan_leader_b',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'd1d1d1d1-0000-4000-8000-0000000000c1',
  'plan-member@example.com',
  'plan_member',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'd1d1d1d1-0000-4000-8000-0000000000f1',
  'plan-outsider@example.com',
  'plan_outsider',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);

select tests.authenticate_as('d1d1d1d1-0000-4000-8000-0000000000a1');
select set_config(
  'tests.study_id',
  public.create_study('Discussion Plan Study')::text,
  true
);
insert into public.sessions (study_id, title)
values (current_setting('tests.study_id')::uuid, 'Discussion Plan Session');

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
      and email is null
  ),
  true
);
select set_config(
  'tests.path',
  current_setting('tests.study_id') || '/' || current_setting('tests.session_id') || '.md',
  true
);

select tests.authenticate_as('d1d1d1d1-0000-4000-8000-0000000000a1');
select public.add_passage(current_setting('tests.session_id')::uuid, 43001001, 43001005);

reset role;
select tests.authenticate_as('d1d1d1d1-0000-4000-8000-0000000000b1');
select public.join_study(current_setting('tests.code'));
reset role;
select tests.authenticate_as('d1d1d1d1-0000-4000-8000-0000000000c1');
select public.join_study(current_setting('tests.code'));
reset role;
select tests.authenticate_as('d1d1d1d1-0000-4000-8000-0000000000a1');
select public.grant_leader(
  current_setting('tests.study_id')::uuid,
  'd1d1d1d1-0000-4000-8000-0000000000b1'
);

select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('discussion-plans', current_setting('tests.path'))$$,
  '42501',
  null,
  'a leader cannot upload a draft before the session is published'
);
select throws_ok(
  $$insert into public.discussion_plans (session_id, storage_path)
    values (current_setting('tests.session_id')::uuid, current_setting('tests.path'))$$,
  '23514',
  null,
  'a leader cannot record a draft before the session is published'
);

select public.publish_session(current_setting('tests.session_id')::uuid);

select throws_ok(
  $$insert into public.discussion_plans (session_id, storage_path)
    values (
      current_setting('tests.session_id')::uuid,
      '00000000-0000-4000-8000-000000000000/' || current_setting('tests.session_id') || '.md'
    )$$,
  '23514',
  null,
  'a path from another study is rejected'
);
select lives_ok(
  $$insert into public.discussion_plans (session_id, storage_path)
    values (current_setting('tests.session_id')::uuid, current_setting('tests.path'))$$,
  'the first leader records the shared draft'
);
select throws_ok(
  $$insert into public.discussion_plans (session_id, storage_path)
    values (current_setting('tests.session_id')::uuid, current_setting('tests.path'))$$,
  '23505',
  null,
  'a session cannot have a second draft row'
);

reset role;
select tests.authenticate_as('d1d1d1d1-0000-4000-8000-0000000000b1');
select isnt_empty(
  $$select storage_path
    from public.discussion_plans
    where session_id = current_setting('tests.session_id')::uuid$$,
  'another leader of the study reads the same draft row'
);

reset role;
select tests.authenticate_as('d1d1d1d1-0000-4000-8000-0000000000c1');
select is_empty(
  $$select 1
    from public.discussion_plans
    where session_id = current_setting('tests.session_id')::uuid$$,
  'a member cannot read the draft row'
);
select throws_ok(
  $$insert into public.discussion_plans (session_id, storage_path)
    values (current_setting('tests.session_id')::uuid, current_setting('tests.path'))$$,
  '42501',
  null,
  'a member cannot record a draft'
);
select is_empty(
  $$update public.discussion_plans
    set updated_at = now()
    where session_id = current_setting('tests.session_id')::uuid
    returning 1$$,
  'a member cannot refresh the draft'
);

reset role;
select tests.authenticate_as('d1d1d1d1-0000-4000-8000-0000000000f1');
select is_empty(
  $$select 1
    from public.discussion_plans
    where session_id = current_setting('tests.session_id')::uuid$$,
  'an outsider cannot read the draft row'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('discussion-plans', current_setting('tests.path'))$$,
  '42501',
  null,
  'an outsider cannot upload the draft file'
);

reset role;
select tests.authenticate_as_anon();
select throws_ok(
  $$select storage_path
    from public.discussion_plans
    where session_id = current_setting('tests.session_id')::uuid$$,
  '42501',
  null,
  'an anonymous request cannot read the draft row'
);

reset role;
select tests.authenticate_as('d1d1d1d1-0000-4000-8000-0000000000a1');
select lives_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('discussion-plans', current_setting('tests.path'))$$,
  'a leader uploads the draft file'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values (
      'discussion-plans',
      '00000000-0000-4000-8000-000000000000/' || current_setting('tests.session_id') || '.md'
    )$$,
  '42501',
  null,
  'an upload under the wrong study folder is denied'
);
select throws_ok(
  $$update public.discussion_plans
    set storage_path = storage_path || '.txt'
    where session_id = current_setting('tests.session_id')::uuid$$,
  '42501',
  null,
  'a leader cannot change the draft path'
);

reset role;
select tests.authenticate_as('d1d1d1d1-0000-4000-8000-0000000000b1');
select lives_ok(
  $$update public.discussion_plans
    set updated_at = now()
    where session_id = current_setting('tests.session_id')::uuid$$,
  'another leader refreshes the shared draft'
);
select isnt_empty(
  $$select 1
    from storage.objects
    where bucket_id = 'discussion-plans'
      and name = current_setting('tests.path')$$,
  'another leader reads the draft file'
);

reset role;
select tests.authenticate_as('d1d1d1d1-0000-4000-8000-0000000000c1');
select is_empty(
  $$select 1
    from storage.objects
    where bucket_id = 'discussion-plans'
      and name = current_setting('tests.path')$$,
  'a member cannot read the draft file'
);

reset role;
select tests.authenticate_as('d1d1d1d1-0000-4000-8000-0000000000a1');
select lives_ok(
  $$delete from public.sessions
    where id = current_setting('tests.session_id')::uuid$$,
  'a leader deletes the session'
);
reset role;
select is_empty(
  $$select 1
    from storage.objects
    where bucket_id = 'discussion-plans'
      and name = current_setting('tests.path')$$,
  'deleting the session deletes the draft file'
);

select * from finish();
rollback;
