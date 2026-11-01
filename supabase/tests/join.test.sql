-- Joining: invite preview, join_study checks in order, the Study Social
-- Contract, and no direct membership writes.
-- Decision: docs/decisions/005-membership-and-invites.md
begin;
select plan(28);

-- Users: A (admin), M (member), R (removed), and N (no profile) are adults;
-- T is a teen.
select tests.create_user(
  'dddddddd-0000-4000-8000-00000000000a',
  'join-a@example.com',
  'join_admin',
  ((now() at time zone 'utc')::date - interval '25 years')::date
);
select tests.create_user(
  'dddddddd-0000-4000-8000-00000000000c',
  'join-m@example.com',
  'join_member',
  ((now() at time zone 'utc')::date - interval '25 years')::date
);
select tests.create_user(
  'dddddddd-0000-4000-8000-00000000000d',
  'join-r@example.com',
  'join_removed',
  ((now() at time zone 'utc')::date - interval '25 years')::date
);
select tests.create_user(
  'dddddddd-0000-4000-8000-00000000000e',
  'join-n@example.com',
  'join_no_profile',
  ((now() at time zone 'utc')::date - interval '25 years')::date
);
select tests.create_user(
  'dddddddd-0000-4000-8000-00000000000f',
  'join-t@example.com',
  'join_teen',
  ((now() at time zone 'utc')::date - interval '15 years')::date
);
delete from public.profiles where id = 'dddddddd-0000-4000-8000-00000000000e';

-- One study with a contract and one without.
select tests.authenticate_as('dddddddd-0000-4000-8000-00000000000a');
select set_config(
  'tests.contract_study_id',
  public.create_study('Contract Study', 'Has a contract', 'Be kind.')::text,
  true
);
select set_config(
  'tests.open_study_id',
  public.create_study('Open Study')::text,
  true
);

reset role;
select set_config(
  'tests.contract_code',
  (select code from public.invites where study_id = current_setting('tests.contract_study_id')::uuid),
  true
);
select set_config(
  'tests.open_code',
  (select code from public.invites where study_id = current_setting('tests.open_study_id')::uuid),
  true
);
insert into public.invites (study_id, code, revoked_at)
values (current_setting('tests.open_study_id')::uuid, 'REVKEDAA', now());
insert into public.invites (study_id, code, email, created_at, expires_at)
values (
  current_setting('tests.open_study_id')::uuid,
  'EXPREDAA',
  'expired@example.com',
  now() - interval '2 days',
  now() - interval '1 day'
);
insert into public.study_removals (study_id, user_id, removed_by)
values (
  current_setting('tests.open_study_id')::uuid,
  'dddddddd-0000-4000-8000-00000000000d',
  'dddddddd-0000-4000-8000-00000000000a'
);

-- Preview, signed out.
select tests.authenticate_as_anon();

select is(
  (select to_jsonb(preview) from public.preview_invite(current_setting('tests.contract_code')) as preview),
  jsonb_build_object('name', 'Contract Study', 'social_contract', 'Be kind.'),
  'preview_invite returns only the study name and contract'
);
select is(
  (select count(*)::integer from public.preview_invite(current_setting('tests.contract_code'))),
  1,
  'preview_invite returns one row'
);
select is(
  (select social_contract from public.preview_invite(current_setting('tests.open_code'))),
  null,
  'preview_invite returns a null contract when the study has none'
);
select is(
  (select name from public.preview_invite(lower(' ' || current_setting('tests.open_code') || ' '))),
  'Open Study',
  'preview_invite ignores case and surrounding spaces'
);
select throws_ok(
  $$select * from public.preview_invite('ZZZZZZZZ')$$,
  'P0002',
  'invalid_invite',
  'an unknown code raises invalid_invite'
);
select throws_ok(
  $$select * from public.preview_invite('REVKEDAA')$$,
  'P0002',
  'invalid_invite',
  'a revoked code raises invalid_invite'
);
select throws_ok(
  $$select * from public.preview_invite('EXPREDAA')$$,
  'P0002',
  'invalid_invite',
  'an expired code raises invalid_invite'
);
select throws_ok(
  $$select * from public.join_study(current_setting('tests.open_code'))$$,
  '42501',
  null,
  'anon cannot call join_study'
);
select throws_ok(
  $$select 1 from public.study_members$$,
  '42501',
  null,
  'anon cannot read study members'
);

-- A non-member who knows a study id cannot join without a valid code.
reset role;
select tests.authenticate_as('dddddddd-0000-4000-8000-00000000000c');

select throws_ok(
  $$insert into public.study_members (study_id, user_id)
    values (current_setting('tests.open_study_id')::uuid, 'dddddddd-0000-4000-8000-00000000000c')$$,
  '42501',
  null,
  'a non-member cannot insert a membership directly'
);
select throws_ok(
  $$select * from public.join_study('ZZZZZZZZ')$$,
  'P0002',
  'invalid_invite',
  'join_study with a made-up code raises invalid_invite'
);
select throws_ok(
  $$select * from public.join_study('REVKEDAA')$$,
  'P0002',
  'invalid_invite',
  'join_study with a revoked code raises invalid_invite'
);
select throws_ok(
  $$select * from public.join_study('EXPREDAA')$$,
  'P0002',
  'invalid_invite',
  'join_study with an expired code raises invalid_invite'
);
select is_empty($$select 1 from public.studies$$, 'failed joins grant no study read');

-- The Study Social Contract.
select throws_ok(
  $$select * from public.join_study(current_setting('tests.contract_code'))$$,
  '22023',
  'contract_required',
  'joining a study with a contract requires acknowledgement'
);
select throws_ok(
  $$select * from public.join_study(current_setting('tests.contract_code'), false)$$,
  '22023',
  'contract_required',
  'a declined acknowledgement is rejected'
);
select results_eq(
  $$select study_id, status from public.join_study(current_setting('tests.contract_code'), true)$$,
  $$values (current_setting('tests.contract_study_id')::uuid, 'joined'::text)$$,
  'an acknowledged join returns the study id and joined'
);
select results_eq(
  $$select role, contract_acknowledged_at is not null
    from public.study_members
    where study_id = current_setting('tests.contract_study_id')::uuid
      and user_id = 'dddddddd-0000-4000-8000-00000000000c'$$,
  $$values ('member'::text, true)$$,
  'the joiner becomes a member with the contract acknowledged'
);
select is(
  (select name from public.studies where id = current_setting('tests.contract_study_id')::uuid),
  'Contract Study',
  'a member reads the study after joining'
);

-- A second join changes nothing.
select set_config(
  'tests.joined_at',
  (
    select joined_at::text
    from public.study_members
    where study_id = current_setting('tests.contract_study_id')::uuid
      and user_id = 'dddddddd-0000-4000-8000-00000000000c'
  ),
  true
);
select results_eq(
  $$select study_id, status from public.join_study(current_setting('tests.contract_code'))$$,
  $$values (current_setting('tests.contract_study_id')::uuid, 'already_member'::text)$$,
  'a second join returns already_member without asking for the contract again'
);
select results_eq(
  $$select count(*)::integer, max(joined_at)::text
    from public.study_members
    where study_id = current_setting('tests.contract_study_id')::uuid
      and user_id = 'dddddddd-0000-4000-8000-00000000000c'$$,
  $$values (1, current_setting('tests.joined_at'))$$,
  'a second join leaves the membership unchanged'
);

-- A study without a contract.
select results_eq(
  $$select status from public.join_study(current_setting('tests.open_code'))$$,
  $$values ('joined'::text)$$,
  'joining a study without a contract needs no acknowledgement'
);
select is(
  (
    select contract_acknowledged_at
    from public.study_members
    where study_id = current_setting('tests.open_study_id')::uuid
      and user_id = 'dddddddd-0000-4000-8000-00000000000c'
  ),
  null,
  'no contract means no acknowledgement time'
);

-- Teens join as members.
reset role;
select tests.authenticate_as('dddddddd-0000-4000-8000-00000000000f');

select results_eq(
  $$select status from public.join_study(current_setting('tests.open_code'))$$,
  $$values ('joined'::text)$$,
  'a teen joins as a member'
);
select is(
  (
    select role
    from public.study_members
    where study_id = current_setting('tests.open_study_id')::uuid
      and user_id = 'dddddddd-0000-4000-8000-00000000000f'
  ),
  'member',
  'a teen joins with the member role'
);

-- A removed user stays out, even with a valid code.
reset role;
select tests.authenticate_as('dddddddd-0000-4000-8000-00000000000d');

select throws_ok(
  $$select * from public.join_study(current_setting('tests.open_code'))$$,
  '42501',
  'removed_from_study',
  'a removed user cannot rejoin with a valid code'
);

-- A user without a profile cannot join.
reset role;
select tests.authenticate_as('dddddddd-0000-4000-8000-00000000000e');

select throws_ok(
  $$select * from public.join_study(current_setting('tests.open_code'))$$,
  '42501',
  'profile_required',
  'a user without a profile cannot join'
);

-- The admin is already a member of their own study.
reset role;
select tests.authenticate_as('dddddddd-0000-4000-8000-00000000000a');

select results_eq(
  $$select status from public.join_study(current_setting('tests.open_code'))$$,
  $$values ('already_member'::text)$$,
  'an admin joining their own study gets already_member'
);

select * from finish();
rollback;
