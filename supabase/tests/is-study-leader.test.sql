-- public.is_study_leader answers only for the signed-in caller.
begin;
select plan(4);

select tests.create_user(
  '11111111-0000-4000-8000-0000000000a1',
  'leader-check-a@example.com',
  'leader_check_admin',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  '11111111-0000-4000-8000-0000000000c1',
  'leader-check-m@example.com',
  'leader_check_member',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  '11111111-0000-4000-8000-0000000000f1',
  'leader-check-x@example.com',
  'leader_check_outsider',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);

select tests.authenticate_as('11111111-0000-4000-8000-0000000000a1');
select set_config(
  'tests.study_id',
  public.create_study('Leader Check')::text,
  true
);

reset role;
select set_config(
  'tests.code',
  (
    select code
    from public.invites
    where study_id = current_setting('tests.study_id')::uuid
  ),
  true
);

select tests.authenticate_as('11111111-0000-4000-8000-0000000000c1');
select public.join_study(current_setting('tests.code'));

reset role;
select tests.authenticate_as('11111111-0000-4000-8000-0000000000a1');
select is(
  public.is_study_leader(current_setting('tests.study_id')::uuid),
  true,
  'an admin is a leader'
);

reset role;
select tests.authenticate_as('11111111-0000-4000-8000-0000000000c1');
select is(
  public.is_study_leader(current_setting('tests.study_id')::uuid),
  false,
  'a member is not a leader'
);

reset role;
select tests.authenticate_as('11111111-0000-4000-8000-0000000000f1');
select is(
  public.is_study_leader(current_setting('tests.study_id')::uuid),
  false,
  'an outsider is not a leader'
);

reset role;
select tests.authenticate_as_anon();
select throws_ok(
  $$select public.is_study_leader(current_setting('tests.study_id')::uuid)$$,
  '42501',
  null,
  'a signed-out caller cannot call is_study_leader'
);

select * from finish();
rollback;
