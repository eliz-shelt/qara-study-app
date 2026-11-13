-- Reactions: own-row reads, covered-verse writes, and anonymous counts.
-- Decisions: docs/decisions/008-reaction-counts.md, docs/decisions/006-verse-identity.md.
begin;
select plan(26);

-- Users: L (study admin), M and N (members), and X (outsider) are adults.
select tests.create_user(
  'dddddddd-0000-4000-8000-0000000000a1',
  'reactions-l@example.com',
  'reactions_leader',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'dddddddd-0000-4000-8000-0000000000c1',
  'reactions-m@example.com',
  'reactions_member',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'dddddddd-0000-4000-8000-0000000000c2',
  'reactions-n@example.com',
  'reactions_neighbor',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'dddddddd-0000-4000-8000-0000000000f1',
  'reactions-x@example.com',
  'reactions_outsider',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);

-- The result columns are fixed in the catalog, before any rows exist.
select results_eq(
  $$select pg_get_function_result(p.oid)
    from pg_proc as p
    join pg_namespace as n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'reaction_counts'$$,
  $$values ('TABLE(verse_ref integer, type text, count bigint)'::text)$$,
  'reaction_counts returns verse_ref, type, and count'
);

-- L creates the study, a published session on John 1:1-5, and a draft.
select tests.authenticate_as('dddddddd-0000-4000-8000-0000000000a1');
select set_config('tests.study_id', public.create_study('Reactions Study')::text, true);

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

select tests.authenticate_as('dddddddd-0000-4000-8000-0000000000a1');
select set_config(
  'tests.passage_id',
  public.add_passage(current_setting('tests.session_id')::uuid, 43001001, 43001005)::text,
  true
);
select public.add_passage(current_setting('tests.draft_id')::uuid, 43001001, 43001005);
select public.publish_session(current_setting('tests.session_id')::uuid);

reset role;
select tests.authenticate_as('dddddddd-0000-4000-8000-0000000000c1');
select public.join_study(current_setting('tests.code'));
reset role;
select tests.authenticate_as('dddddddd-0000-4000-8000-0000000000c2');
select public.join_study(current_setting('tests.code'));

-- The closed set of types is enforced even for the table owner.
reset role;
select throws_ok(
  $$insert into public.reactions (session_id, verse_ref, user_id, type)
    values (
      current_setting('tests.session_id')::uuid,
      43001001,
      'dddddddd-0000-4000-8000-0000000000c1',
      'love'
    )$$,
  '23514',
  null,
  'love is not a reaction type'
);

-- M reacts on a published, covered verse, and nowhere else.
select tests.authenticate_as('dddddddd-0000-4000-8000-0000000000c1');

select lives_ok(
  $$insert into public.reactions (session_id, verse_ref, user_id, type)
    values (
      current_setting('tests.session_id')::uuid,
      43001001,
      'dddddddd-0000-4000-8000-0000000000c1',
      'happy'
    )$$,
  'a member reacts on a covered verse of a published session'
);
select throws_ok(
  $$insert into public.reactions (session_id, verse_ref, user_id, type)
    values (
      current_setting('tests.session_id')::uuid,
      43001001,
      'dddddddd-0000-4000-8000-0000000000c2',
      'happy'
    )$$,
  '42501',
  null,
  'a member cannot react as another user'
);
select throws_ok(
  $$insert into public.reactions (session_id, verse_ref, user_id, type)
    values (
      current_setting('tests.draft_id')::uuid,
      43001001,
      'dddddddd-0000-4000-8000-0000000000c1',
      'happy'
    )$$,
  '42501',
  null,
  'a member cannot react on a draft session'
);
select throws_ok(
  $$insert into public.reactions (session_id, verse_ref, user_id, type)
    values (
      current_setting('tests.session_id')::uuid,
      43001006,
      'dddddddd-0000-4000-8000-0000000000c1',
      'happy'
    )$$,
  '42501',
  null,
  'a member cannot react on a verse the session does not cover'
);

-- N reacts on the same verse. M still sees only M's row.
reset role;
select tests.authenticate_as('dddddddd-0000-4000-8000-0000000000c2');

select lives_ok(
  $$insert into public.reactions (session_id, verse_ref, user_id, type)
    values (
      current_setting('tests.session_id')::uuid,
      43001001,
      'dddddddd-0000-4000-8000-0000000000c2',
      'happy'
    )$$,
  'a second member reacts on the same verse'
);

reset role;
select tests.authenticate_as('dddddddd-0000-4000-8000-0000000000c1');

select results_eq(
  $$select verse_ref::integer, user_id, type from public.reactions$$,
  $$values (43001001, 'dddddddd-0000-4000-8000-0000000000c1'::uuid, 'happy')$$,
  'a member reads only their own reaction'
);
select results_eq(
  $$select verse_ref, type, count
    from public.reaction_counts(current_setting('tests.session_id')::uuid)$$,
  $$values (43001001, 'happy'::text, 2::bigint)$$,
  'two members'' reactions on one verse count 2'
);

-- A leader sees counts and none of the rows behind them.
reset role;
select tests.authenticate_as('dddddddd-0000-4000-8000-0000000000a1');

select is_empty(
  $$select 1 from public.reactions$$,
  'a leader reads no other member''s reaction'
);
select throws_ok(
  $$select * from public.reaction_counts(current_setting('tests.draft_id')::uuid)$$,
  'P0002',
  'session_not_found',
  'reaction_counts rejects a draft session'
);

-- An outsider gets an error, and a signed-out caller cannot call the function.
reset role;
select tests.authenticate_as('dddddddd-0000-4000-8000-0000000000f1');

select throws_ok(
  $$select * from public.reaction_counts(current_setting('tests.session_id')::uuid)$$,
  'P0002',
  'session_not_found',
  'a non-member gets an error from reaction_counts'
);
select throws_ok(
  $$insert into public.reactions (session_id, verse_ref, user_id, type)
    values (
      current_setting('tests.session_id')::uuid,
      43001001,
      'dddddddd-0000-4000-8000-0000000000f1',
      'happy'
    )$$,
  '42501',
  null,
  'a non-member cannot react'
);

reset role;
select tests.authenticate_as_anon();

select throws_ok(
  $$select * from public.reaction_counts(current_setting('tests.session_id')::uuid)$$,
  '42501',
  null,
  'a signed-out caller cannot read reaction counts'
);

-- M changes type, and only type.
reset role;
select tests.authenticate_as('dddddddd-0000-4000-8000-0000000000c1');

select lives_ok(
  $$update public.reactions set type = 'confused'
    where verse_ref = 43001001$$,
  'a member changes their reaction type'
);
select throws_ok(
  $$update public.reactions set verse_ref = 43001002
    where verse_ref = 43001001$$,
  '42501',
  null,
  'a member cannot move a reaction to another verse'
);
select results_eq(
  $$select verse_ref, type, count
    from public.reaction_counts(current_setting('tests.session_id')::uuid)$$,
  $$values
      (43001001, 'confused'::text, 1::bigint),
      (43001001, 'happy'::text, 1::bigint)$$,
  'a changed reaction is counted under its new type'
);

-- N cannot change M's row, because N cannot see it.
reset role;
select tests.authenticate_as('dddddddd-0000-4000-8000-0000000000c2');

select is_empty(
  $$update public.reactions set type = 'sad'
    where user_id = 'dddddddd-0000-4000-8000-0000000000c1'
    returning 1$$,
  'a member cannot change another member''s reaction'
);

-- Removing the passage keeps the row and drops it from the counts.
reset role;
select tests.authenticate_as('dddddddd-0000-4000-8000-0000000000a1');

select lives_ok(
  $$delete from public.passages where id = current_setting('tests.passage_id')::uuid$$,
  'a leader removes the passage under the reactions'
);

reset role;
select tests.authenticate_as('dddddddd-0000-4000-8000-0000000000c2');

select isnt_empty(
  $$select 1 from public.reactions where verse_ref = 43001001$$,
  'a member still reads their reaction after its passage is removed'
);
select is_empty(
  $$select 1 from public.reaction_counts(current_setting('tests.session_id')::uuid)$$,
  'counts omit a verse the session no longer covers'
);
select is_empty(
  $$update public.reactions set type = 'sad' where verse_ref = 43001001 returning 1$$,
  'a member cannot change a reaction on an uncovered verse'
);
select is_empty(
  $$delete from public.reactions where verse_ref = 43001001 returning 1$$,
  'a member cannot clear a reaction on an uncovered verse'
);

-- Restoring the passage counts the row again, and the member can then clear it.
reset role;
select tests.authenticate_as('dddddddd-0000-4000-8000-0000000000a1');
select public.add_passage(current_setting('tests.session_id')::uuid, 43001001, 43001005);

reset role;
select tests.authenticate_as('dddddddd-0000-4000-8000-0000000000c2');

select results_eq(
  $$select verse_ref, type, count
    from public.reaction_counts(current_setting('tests.session_id')::uuid)$$,
  $$values
      (43001001, 'confused'::text, 1::bigint),
      (43001001, 'happy'::text, 1::bigint)$$,
  'counts include a reaction again when its verse is covered'
);
select lives_ok(
  $$delete from public.reactions where verse_ref = 43001001$$,
  'a member clears their reaction on a covered verse'
);
select results_eq(
  $$select verse_ref, type, count
    from public.reaction_counts(current_setting('tests.session_id')::uuid)$$,
  $$values (43001001, 'confused'::text, 1::bigint)$$,
  'clearing a reaction removes it from the counts'
);

select * from finish();
rollback;
