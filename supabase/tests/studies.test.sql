-- Studies: adult-only creation, member and leader reads, no client writes,
-- co-member display names, the last-admin rule, and study deletion cascades.
-- Decisions: docs/decisions/005-membership-and-invites.md,
-- docs/decisions/009-deletion-semantics.md
begin;
select plan(34);

-- Users: A (admin), L (leader), M (member), R (removed), and O (outsider)
-- are adults; T is a teen.
select tests.create_user(
  'cccccccc-0000-4000-8000-00000000000a',
  'studies-a@example.com',
  'study_admin',
  ((now() at time zone 'utc')::date - interval '25 years')::date
);
select tests.create_user(
  'cccccccc-0000-4000-8000-00000000000b',
  'studies-l@example.com',
  'study_leader',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'cccccccc-0000-4000-8000-00000000000c',
  'studies-m@example.com',
  'study_member',
  ((now() at time zone 'utc')::date - interval '25 years')::date
);
select tests.create_user(
  'cccccccc-0000-4000-8000-00000000000d',
  'studies-r@example.com',
  'study_removed',
  ((now() at time zone 'utc')::date - interval '25 years')::date
);
select tests.create_user(
  'cccccccc-0000-4000-8000-00000000000e',
  'studies-o@example.com',
  'study_outsider',
  ((now() at time zone 'utc')::date - interval '25 years')::date
);
select tests.create_user(
  'cccccccc-0000-4000-8000-00000000000f',
  'studies-t@example.com',
  'study_teen',
  ((now() at time zone 'utc')::date - interval '15 years')::date
);

-- Creation is adult-only.
select tests.authenticate_as('cccccccc-0000-4000-8000-00000000000f');

select throws_ok(
  $$select public.create_study('Teen Study')$$,
  '42501',
  'adult_required',
  'a teen cannot create a study'
);

reset role;
select tests.authenticate_as('cccccccc-0000-4000-8000-00000000000a');

select throws_ok(
  $$select public.create_study('   ')$$,
  '22023',
  'study_name_required',
  'a blank study name is rejected'
);
select isnt(
  set_config(
    'tests.study_id',
    public.create_study('  Test Study  ', 'Gospel of John', 'Be kind.')::text,
    true
  ),
  null,
  'an adult creates a study'
);
select is(
  (select name from public.studies where id = current_setting('tests.study_id')::uuid),
  'Test Study',
  'the study name is trimmed'
);
select is(
  (
    select role
    from public.study_members
    where study_id = current_setting('tests.study_id')::uuid
      and user_id = 'cccccccc-0000-4000-8000-00000000000a'
  ),
  'admin',
  'the creator becomes the study admin'
);
select isnt(
  (
    select contract_acknowledged_at
    from public.study_members
    where study_id = current_setting('tests.study_id')::uuid
      and user_id = 'cccccccc-0000-4000-8000-00000000000a'
  ),
  null,
  'the creator acknowledges the study''s own contract'
);
select is(
  (
    select count(*)::integer
    from public.study_members
    where study_id = current_setting('tests.study_id')::uuid
  ),
  1,
  'the new study has exactly one member'
);
select is(
  (
    select count(*)::integer
    from public.invites
    where study_id = current_setting('tests.study_id')::uuid
      and email is null
      and revoked_at is null
  ),
  1,
  'the new study has one shared invite'
);
select matches(
  (select code from public.invites where study_id = current_setting('tests.study_id')::uuid),
  '^[A-HJ-NP-Z2-9]{8}$',
  'the shared invite code uses the invite code format'
);

-- Seed a leader, a member, and a removal. 3.3 and 3.4 add the RPCs for these.
reset role;
insert into public.study_members (study_id, user_id, role)
values
  (current_setting('tests.study_id')::uuid, 'cccccccc-0000-4000-8000-00000000000b', 'leader'),
  (current_setting('tests.study_id')::uuid, 'cccccccc-0000-4000-8000-00000000000c', 'member');
insert into public.study_removals (study_id, user_id, removed_by)
values (
  current_setting('tests.study_id')::uuid,
  'cccccccc-0000-4000-8000-00000000000d',
  'cccccccc-0000-4000-8000-00000000000b'
);

-- As the member.
select tests.authenticate_as('cccccccc-0000-4000-8000-00000000000c');

select is(
  (select count(*)::integer from public.studies),
  1,
  'a member reads their study'
);
select is(
  (select count(*)::integer from public.study_members),
  3,
  'a member reads their study''s members'
);
select is_empty(
  $$select 1 from public.invites$$,
  'a member who is not a leader cannot read invites'
);
select is_empty(
  $$select 1 from public.study_removals$$,
  'a member who is not a leader cannot read removals'
);
select is(
  (select display_name from public.profiles where id = 'cccccccc-0000-4000-8000-00000000000a'),
  'study_admin',
  'a member reads a co-member''s display name'
);
select throws_ok(
  $$update public.study_members set role = 'admin'
    where user_id = 'cccccccc-0000-4000-8000-00000000000c'$$,
  '42501',
  null,
  'a member cannot promote themselves'
);
select throws_ok(
  $$delete from public.study_members
    where user_id = 'cccccccc-0000-4000-8000-00000000000a'$$,
  '42501',
  null,
  'a member cannot delete another membership'
);

-- As the leader.
reset role;
select tests.authenticate_as('cccccccc-0000-4000-8000-00000000000b');

select is(
  (select count(*)::integer from public.invites),
  1,
  'a leader reads their study''s invites'
);
select is(
  (select count(*)::integer from public.study_removals),
  1,
  'a leader reads their study''s removals'
);
select throws_ok(
  $$insert into public.invites (study_id, code)
    values (current_setting('tests.study_id')::uuid, 'ABCDEFGH')$$,
  '42501',
  null,
  'a leader cannot insert an invite directly'
);

-- As the outsider.
reset role;
select tests.authenticate_as('cccccccc-0000-4000-8000-00000000000e');

select is_empty($$select 1 from public.studies$$, 'a non-member cannot read the study');
select is_empty($$select 1 from public.study_members$$, 'a non-member cannot read its members');
select is_empty($$select 1 from public.invites$$, 'a non-member cannot read its invites');
select is_empty(
  $$select 1 from public.profiles where id = 'cccccccc-0000-4000-8000-00000000000a'$$,
  'a user who shares no study cannot read a display name'
);
select throws_ok(
  $$insert into public.study_members (study_id, user_id, role)
    values (current_setting('tests.study_id')::uuid, 'cccccccc-0000-4000-8000-00000000000e', 'admin')$$,
  '42501',
  null,
  'a non-member cannot insert an admin row for themselves'
);
select throws_ok(
  $$insert into public.studies (name) values ('Sneaky Study')$$,
  '42501',
  null,
  'an authenticated user cannot insert a study directly'
);

-- As a signed-out client.
reset role;
select tests.authenticate_as_anon();

select throws_ok(
  $$select 1 from public.studies$$,
  '42501',
  null,
  'anon cannot read studies'
);
select throws_ok(
  $$select public.create_study('Anon Study')$$,
  '42501',
  null,
  'anon cannot call create_study'
);

-- Last admin.
reset role;

select throws_ok(
  $$delete from auth.users where id = 'cccccccc-0000-4000-8000-00000000000a'$$,
  'P0001',
  'last_admin',
  'deleting the only admin''s Auth user fails'
);
select throws_ok(
  $$update public.study_members set role = 'leader'
    where user_id = 'cccccccc-0000-4000-8000-00000000000a'$$,
  'P0001',
  'last_admin',
  'the only admin cannot step down'
);
update public.study_members set role = 'admin'
  where user_id = 'cccccccc-0000-4000-8000-00000000000b';
select lives_ok(
  $$delete from auth.users where id = 'cccccccc-0000-4000-8000-00000000000a'$$,
  'an admin''s Auth user can be deleted while another admin remains'
);

-- Deleting the study cascades, including its last admin.
select lives_ok(
  $$delete from public.studies where id = current_setting('tests.study_id')::uuid$$,
  'deleting a study is not blocked by the last-admin rule'
);
select is(
  (
    select count(*)::integer
    from public.study_members
    where study_id = current_setting('tests.study_id')::uuid
  ),
  0,
  'deleting the study removes its members'
);
select is(
  (
    select count(*)::integer
    from public.invites
    where study_id = current_setting('tests.study_id')::uuid
  ),
  0,
  'deleting the study removes its invites'
);
select is(
  (
    select count(*)::integer
    from public.study_removals
    where study_id = current_setting('tests.study_id')::uuid
  ),
  0,
  'deleting the study removes its removals'
);

select * from finish();
rollback;
