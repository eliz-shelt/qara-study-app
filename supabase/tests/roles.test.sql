-- Roles, removal, leaving, and deleting a study.
-- Decisions: docs/decisions/005-membership-and-invites.md,
-- docs/decisions/009-deletion-semantics.md
begin;
select plan(53);

-- Users: A1 (first admin), A2 (second admin), L (leader), M (member who is
-- removed), Q (member who leaves), and X (outsider) are adults; T is a teen.
select tests.create_user(
  'eeeeeeee-0000-4000-8000-0000000000a1',
  'roles-a1@example.com',
  'roles_admin_one',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'eeeeeeee-0000-4000-8000-0000000000a2',
  'roles-a2@example.com',
  'roles_admin_two',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'eeeeeeee-0000-4000-8000-0000000000b1',
  'roles-l@example.com',
  'roles_leader',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'eeeeeeee-0000-4000-8000-0000000000c1',
  'roles-m@example.com',
  'roles_member',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'eeeeeeee-0000-4000-8000-0000000000e1',
  'roles-q@example.com',
  'roles_leaver',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'eeeeeeee-0000-4000-8000-0000000000f1',
  'roles-x@example.com',
  'roles_outsider',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'eeeeeeee-0000-4000-8000-0000000000d1',
  'roles-t@example.com',
  'roles_teen',
  ((now() at time zone 'utc')::date - interval '15 years')::date
);

-- A1 creates the study. Everyone except X joins with the shared code.
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000a1');
select set_config('tests.study_id', public.create_study('Roles Study')::text, true);

reset role;
select set_config(
  'tests.first_code',
  (select code from public.invites where study_id = current_setting('tests.study_id')::uuid),
  true
);
insert into public.invites (study_id, code, email)
values (current_setting('tests.study_id')::uuid, 'EMAXLAAA', 'roles-m@example.com');

select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000a2');
select public.join_study(current_setting('tests.first_code'));
reset role;
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000b1');
select public.join_study(current_setting('tests.first_code'));
reset role;
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000c1');
select public.join_study(current_setting('tests.first_code'));
reset role;
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000e1');
select public.join_study(current_setting('tests.first_code'));
reset role;
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000d1');
select public.join_study(current_setting('tests.first_code'));

-- Signed-out callers cannot change roles.
reset role;
select tests.authenticate_as_anon();

select throws_ok(
  $$select public.grant_leader(current_setting('tests.study_id')::uuid, 'eeeeeeee-0000-4000-8000-0000000000b1')$$,
  '42501',
  null,
  'anon cannot call grant_leader'
);

-- The admin grants leader to an adult, never to a teen.
reset role;
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000a1');

select lives_ok(
  $$select public.grant_leader(current_setting('tests.study_id')::uuid, 'eeeeeeee-0000-4000-8000-0000000000b1')$$,
  'an admin grants leader to an adult member'
);
select is(
  (select role from public.study_members
   where study_id = current_setting('tests.study_id')::uuid
     and user_id = 'eeeeeeee-0000-4000-8000-0000000000b1'),
  'leader',
  'the adult member becomes a leader'
);
select throws_ok(
  $$select public.grant_leader(current_setting('tests.study_id')::uuid, 'eeeeeeee-0000-4000-8000-0000000000d1')$$,
  '42501',
  'adult_required',
  'granting leader to a teen fails'
);
select throws_ok(
  $$select public.grant_admin(current_setting('tests.study_id')::uuid, 'eeeeeeee-0000-4000-8000-0000000000d1')$$,
  '42501',
  'adult_required',
  'granting admin to a teen fails'
);
select is(
  (select role from public.study_members
   where study_id = current_setting('tests.study_id')::uuid
     and user_id = 'eeeeeeee-0000-4000-8000-0000000000d1'),
  'member',
  'the teen stays a member'
);
select throws_ok(
  $$select public.grant_leader(current_setting('tests.study_id')::uuid, 'eeeeeeee-0000-4000-8000-0000000000b1')$$,
  '22023',
  'invalid_target_role',
  'granting leader to a leader fails'
);
select throws_ok(
  $$select public.grant_leader(current_setting('tests.study_id')::uuid, 'eeeeeeee-0000-4000-8000-0000000000f1')$$,
  'P0002',
  'not_a_member',
  'granting leader to a non-member fails'
);

-- The only admin cannot step down or leave.
select throws_ok(
  $$select public.step_down_admin(current_setting('tests.study_id')::uuid)$$,
  'P0001',
  'last_admin',
  'the only admin cannot step down'
);
select throws_ok(
  $$select public.leave_study(current_setting('tests.study_id')::uuid)$$,
  'P0001',
  'last_admin',
  'the only admin cannot leave'
);

-- A leader who is not an admin cannot change roles or delete the study.
reset role;
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000b1');

select throws_ok(
  $$select public.grant_leader(current_setting('tests.study_id')::uuid, 'eeeeeeee-0000-4000-8000-0000000000c1')$$,
  '42501',
  'admin_required',
  'a leader cannot grant leader'
);
select throws_ok(
  $$select public.revoke_leader(current_setting('tests.study_id')::uuid, 'eeeeeeee-0000-4000-8000-0000000000b1')$$,
  '42501',
  'admin_required',
  'a leader cannot revoke leader'
);
select throws_ok(
  $$select public.grant_admin(current_setting('tests.study_id')::uuid, 'eeeeeeee-0000-4000-8000-0000000000a2')$$,
  '42501',
  'admin_required',
  'a leader cannot designate an admin'
);
select throws_ok(
  $$select public.delete_study(current_setting('tests.study_id')::uuid)$$,
  '42501',
  'admin_required',
  'a leader cannot delete the study'
);
select throws_ok(
  $$select public.remove_member(current_setting('tests.study_id')::uuid, 'eeeeeeee-0000-4000-8000-0000000000a1')$$,
  '22023',
  'invalid_target_role',
  'a leader cannot remove an admin'
);

-- A member who is not a leader cannot remove, allow rejoin, or list removals.
reset role;
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000c1');

select throws_ok(
  $$select public.remove_member(current_setting('tests.study_id')::uuid, 'eeeeeeee-0000-4000-8000-0000000000e1')$$,
  '42501',
  'leader_required',
  'a member cannot remove a member'
);
select throws_ok(
  $$select public.allow_rejoin(current_setting('tests.study_id')::uuid, 'eeeeeeee-0000-4000-8000-0000000000e1')$$,
  '42501',
  'leader_required',
  'a member cannot allow rejoin'
);
select throws_ok(
  $$select * from public.list_study_removals(current_setting('tests.study_id')::uuid)$$,
  '42501',
  'leader_required',
  'a member cannot list removals'
);
select throws_ok(
  $$update public.study_members set role = 'admin'
    where user_id = 'eeeeeeee-0000-4000-8000-0000000000c1'$$,
  '42501',
  null,
  'a member cannot update a role directly'
);
select throws_ok(
  $$select public.step_down_admin(current_setting('tests.study_id')::uuid)$$,
  '42501',
  'admin_required',
  'a member cannot step down from admin'
);

-- A second admin. No one revokes an admin, and a leader is revoked before removal.
reset role;
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000a1');

select lives_ok(
  $$select public.grant_admin(current_setting('tests.study_id')::uuid, 'eeeeeeee-0000-4000-8000-0000000000a2')$$,
  'an admin designates an adult member as admin'
);
select throws_ok(
  $$select public.revoke_leader(current_setting('tests.study_id')::uuid, 'eeeeeeee-0000-4000-8000-0000000000a2')$$,
  '22023',
  'invalid_target_role',
  'an admin cannot revoke another admin'
);
select throws_ok(
  $$select public.remove_member(current_setting('tests.study_id')::uuid, 'eeeeeeee-0000-4000-8000-0000000000b1')$$,
  '22023',
  'invalid_target_role',
  'an admin cannot remove a leader without revoking first'
);
select lives_ok(
  $$select public.revoke_leader(current_setting('tests.study_id')::uuid, 'eeeeeeee-0000-4000-8000-0000000000b1')$$,
  'an admin revokes a leader'
);
select is(
  (select role from public.study_members
   where study_id = current_setting('tests.study_id')::uuid
     and user_id = 'eeeeeeee-0000-4000-8000-0000000000b1'),
  'member',
  'the revoked leader becomes a member'
);
select lives_ok(
  $$select public.grant_leader(current_setting('tests.study_id')::uuid, 'eeeeeeee-0000-4000-8000-0000000000b1')$$,
  'an admin grants leader again'
);

-- With a second admin, the first can step down and leave.
select lives_ok(
  $$select public.step_down_admin(current_setting('tests.study_id')::uuid)$$,
  'an admin steps down while another admin remains'
);
select is(
  (select role from public.study_members
   where study_id = current_setting('tests.study_id')::uuid
     and user_id = 'eeeeeeee-0000-4000-8000-0000000000a1'),
  'leader',
  'an admin who steps down becomes a leader'
);

reset role;
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000a2');
select lives_ok(
  $$select public.grant_admin(current_setting('tests.study_id')::uuid, 'eeeeeeee-0000-4000-8000-0000000000a1')$$,
  'an admin designates a leader as admin'
);

reset role;
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000a1');
select lives_ok(
  $$select public.leave_study(current_setting('tests.study_id')::uuid)$$,
  'an admin leaves while another admin remains'
);
select is_empty(
  $$select 1 from public.studies where id = current_setting('tests.study_id')::uuid$$,
  'an admin who left no longer reads the study'
);

-- A leader removes a member.
reset role;
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000b1');

select lives_ok(
  $$select public.remove_member(current_setting('tests.study_id')::uuid, 'eeeeeeee-0000-4000-8000-0000000000c1')$$,
  'a leader removes a member'
);
select results_eq(
  $$select user_id, display_name
    from public.list_study_removals(current_setting('tests.study_id')::uuid)$$,
  $$values ('eeeeeeee-0000-4000-8000-0000000000c1'::uuid, 'roles_member'::text)$$,
  'a leader lists the removed member by name'
);
select is(
  (select removed_by from public.study_removals
   where study_id = current_setting('tests.study_id')::uuid
     and user_id = 'eeeeeeee-0000-4000-8000-0000000000c1'),
  'eeeeeeee-0000-4000-8000-0000000000b1'::uuid,
  'the removal records who removed the member'
);

reset role;
select set_config(
  'tests.second_code',
  (select code from public.invites
   where study_id = current_setting('tests.study_id')::uuid
     and email is null
     and revoked_at is null),
  true
);
select isnt(
  current_setting('tests.second_code'),
  current_setting('tests.first_code'),
  'removal issues a new shared code'
);
select is(
  (select revoked_at is not null from public.invites where code = current_setting('tests.first_code')),
  true,
  'removal revokes the old shared code'
);
select is(
  (select revoked_at from public.invites where code = 'EMAXLAAA'),
  null,
  'removal leaves per-email invites valid'
);

-- The removed member loses access and cannot rejoin with any code.
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000c1');

select is_empty(
  $$select 1 from public.studies where id = current_setting('tests.study_id')::uuid$$,
  'a removed member cannot read the study'
);
select throws_ok(
  $$select * from public.join_study(current_setting('tests.first_code'))$$,
  'P0002',
  'invalid_invite',
  'the old shared code raises invalid_invite'
);
select throws_ok(
  $$select * from public.join_study(current_setting('tests.second_code'))$$,
  '42501',
  'removed_from_study',
  'the new shared code raises removed_from_study'
);
select throws_ok(
  $$select * from public.join_study('EMAXLAAA')$$,
  '42501',
  'removed_from_study',
  'a per-email code raises removed_from_study'
);

-- A leader allows rejoining; the user joins with the new code.
reset role;
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000b1');

select lives_ok(
  $$select public.allow_rejoin(current_setting('tests.study_id')::uuid, 'eeeeeeee-0000-4000-8000-0000000000c1')$$,
  'a leader allows a removed member to rejoin'
);
select throws_ok(
  $$select public.allow_rejoin(current_setting('tests.study_id')::uuid, 'eeeeeeee-0000-4000-8000-0000000000c1')$$,
  'P0002',
  'not_removed',
  'allowing rejoin twice raises not_removed'
);

reset role;
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000c1');
select results_eq(
  $$select status from public.join_study(current_setting('tests.second_code'))$$,
  $$values ('joined'::text)$$,
  'after allow_rejoin, the user joins with the new shared code'
);

-- A member leaves, loses access, and rejoins with a valid code.
reset role;
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000e1');

select lives_ok(
  $$select public.leave_study(current_setting('tests.study_id')::uuid)$$,
  'a member leaves'
);
select is_empty(
  $$select 1 from public.studies where id = current_setting('tests.study_id')::uuid$$,
  'a member who left cannot read the study'
);
select results_eq(
  $$select status from public.join_study(current_setting('tests.second_code'))$$,
  $$values ('joined'::text)$$,
  'a member who left rejoins with a valid code'
);

reset role;
select is(
  (select code from public.invites
   where study_id = current_setting('tests.study_id')::uuid
     and email is null
     and revoked_at is null),
  current_setting('tests.second_code'),
  'leaving does not rotate the shared code'
);

select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000f1');
select throws_ok(
  $$select public.leave_study(current_setting('tests.study_id')::uuid)$$,
  'P0002',
  'not_a_member',
  'a non-member cannot leave'
);
select throws_ok(
  $$select public.delete_study(current_setting('tests.study_id')::uuid)$$,
  '42501',
  'admin_required',
  'a non-member cannot delete the study'
);

-- The admin deletes the study.
reset role;
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000a2');

select lives_ok(
  $$select public.delete_study(current_setting('tests.study_id')::uuid)$$,
  'an admin deletes the study'
);

reset role;
select tests.authenticate_as('eeeeeeee-0000-4000-8000-0000000000c1');
select is_empty(
  $$select 1 from public.studies where id = current_setting('tests.study_id')::uuid$$,
  'after delete_study, a member cannot read the study'
);

reset role;
select is(
  (select count(*)::integer from public.study_members
   where study_id = current_setting('tests.study_id')::uuid),
  0,
  'deleting the study removes its members'
);

select * from finish();
rollback;
