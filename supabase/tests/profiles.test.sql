-- Profiles: private birthdates, immutable age and consent, unique names, and
-- atomic sign-up. Decision: docs/decisions/003-profiles-and-sign-up.md
begin;
select plan(31);

-- Users: A and B are adults (25), T is a teen (15).
select tests.create_user(
  'bbbbbbbb-0000-4000-8000-00000000000a',
  'profiles-a@example.com',
  'alice_a',
  ((now() at time zone 'utc')::date - interval '25 years')::date
);
select tests.create_user(
  'bbbbbbbb-0000-4000-8000-00000000000b',
  'profiles-b@example.com',
  'bob_b',
  ((now() at time zone 'utc')::date - interval '25 years')::date
);
select tests.create_user(
  'bbbbbbbb-0000-4000-8000-00000000000c',
  'profiles-t@example.com',
  'teen-t',
  ((now() at time zone 'utc')::date - interval '15 years')::date
);

-- The trigger creates both rows.
select is(
  (select display_name from public.profiles where id = 'bbbbbbbb-0000-4000-8000-00000000000a'),
  'alice_a',
  'sign-up creates the profiles row with the requested name'
);
select isnt(
  (
    select social_contract_accepted_at
    from public.profile_private
    where user_id = 'bbbbbbbb-0000-4000-8000-00000000000a'
  ),
  null,
  'sign-up creates the profile_private row with the contract acceptance time'
);

-- The trigger rejects invalid sign-ups and leaves no Auth user.
select throws_ok(
  $$select tests.create_user(
    'bbbbbbbb-0000-4000-8000-0000000000d1',
    'profiles-young@example.com',
    'young_one',
    ((now() at time zone 'utc')::date - interval '12 years')::date
  )$$,
  '23514',
  'Users must be 13 or older',
  'sign-up rejects a 12-year-old'
);
select is(
  (select count(*)::integer from auth.users where id = 'bbbbbbbb-0000-4000-8000-0000000000d1'),
  0,
  'a rejected under-13 sign-up leaves no auth.users row'
);
select throws_ok(
  $$select tests.create_user(
    'bbbbbbbb-0000-4000-8000-0000000000d2',
    'profiles-nocontract@example.com',
    'no_contract',
    '1990-01-01',
    false
  )$$,
  '23514',
  'The Social Contract must be accepted',
  'sign-up rejects an unaccepted Social Contract'
);
select is(
  (select count(*)::integer from auth.users where id = 'bbbbbbbb-0000-4000-8000-0000000000d2'),
  0,
  'a rejected no-contract sign-up leaves no auth.users row'
);
select throws_ok(
  $$select tests.create_user(
    'bbbbbbbb-0000-4000-8000-0000000000d3',
    'profiles-nobirthdate@example.com',
    'no_birthdate',
    null
  )$$,
  '22007',
  'Birthdate must be a valid YYYY-MM-DD date',
  'sign-up rejects a missing birthdate'
);
select throws_ok(
  $$select tests.create_user(
    'bbbbbbbb-0000-4000-8000-0000000000d4',
    'profiles-badname@example.com',
    'bad name!'
  )$$,
  '23514',
  'Display name must be 3 to 30 letters, numbers, underscores, or hyphens',
  'sign-up rejects a name with spaces or punctuation'
);
select throws_ok(
  $$select tests.create_user(
    'bbbbbbbb-0000-4000-8000-0000000000d5',
    'profiles-short@example.com',
    'ab'
  )$$,
  '23514',
  'Display name must be 3 to 30 letters, numbers, underscores, or hyphens',
  'sign-up rejects a name shorter than 3 characters'
);
select throws_ok(
  $$select tests.create_user(
    'bbbbbbbb-0000-4000-8000-0000000000d6',
    'profiles-dupe@example.com',
    'BOB_B'
  )$$,
  '23505',
  'Display name is taken',
  'sign-up rejects a name that differs from an existing one only in case'
);
select is(
  (select count(*)::integer from auth.users where id = 'bbbbbbbb-0000-4000-8000-0000000000d6'),
  0,
  'a rejected duplicate-name sign-up leaves no auth.users row'
);

-- As user A.
select tests.authenticate_as('bbbbbbbb-0000-4000-8000-00000000000a');

select is(
  (select count(*)::integer from public.profile_private),
  1,
  'A sees exactly one profile_private row'
);
select is_empty(
  $$select 1 from public.profile_private where user_id = 'bbbbbbbb-0000-4000-8000-00000000000b'$$,
  'A cannot read B''s profile_private row'
);
select is_empty(
  $$select 1 from public.profiles where id = 'bbbbbbbb-0000-4000-8000-00000000000b'$$,
  'A cannot read B''s profiles row before they share a study'
);
select throws_ok(
  $$update public.profile_private set birthdate = '1970-01-01'
    where user_id = 'bbbbbbbb-0000-4000-8000-00000000000a'$$,
  '42501',
  null,
  'A cannot update their own birthdate'
);
select throws_ok(
  $$update public.profile_private set social_contract_accepted_at = null
    where user_id = 'bbbbbbbb-0000-4000-8000-00000000000a'$$,
  '42501',
  null,
  'A cannot update their own social_contract_accepted_at'
);
select throws_ok(
  $$insert into public.profile_private (user_id, birthdate, social_contract_accepted_at)
    values ('bbbbbbbb-0000-4000-8000-00000000000a', '1970-01-01', now())$$,
  '42501',
  null,
  'A cannot insert a profile_private row'
);
select throws_ok(
  $$insert into public.profiles (id, display_name)
    values ('bbbbbbbb-0000-4000-8000-00000000000a', 'second_a')$$,
  '42501',
  null,
  'A cannot insert a profiles row'
);
select throws_ok(
  $$update public.profiles set id = 'bbbbbbbb-0000-4000-8000-00000000000b'
    where id = 'bbbbbbbb-0000-4000-8000-00000000000a'$$,
  '42501',
  null,
  'A cannot update their profile id'
);
select lives_ok(
  $$update public.profiles set display_name = 'alice_new'
    where id = 'bbbbbbbb-0000-4000-8000-00000000000a'$$,
  'A can update their own display_name'
);
select is(
  (select display_name from public.profiles where id = 'bbbbbbbb-0000-4000-8000-00000000000a'),
  'alice_new',
  'A''s display_name change is saved'
);
select throws_ok(
  $$update public.profiles set display_name = 'Bob_B'
    where id = 'bbbbbbbb-0000-4000-8000-00000000000a'$$,
  '23505',
  null,
  'A cannot rename to a name that differs from B''s only in case'
);
select throws_ok(
  $$update public.profiles set display_name = 'not ok'
    where id = 'bbbbbbbb-0000-4000-8000-00000000000a'$$,
  '23514',
  null,
  'A cannot rename to a name with a space'
);
update public.profiles set display_name = 'hacked'
  where id = 'bbbbbbbb-0000-4000-8000-00000000000b';

select is(private.is_adult('bbbbbbbb-0000-4000-8000-00000000000a'), true, 'a 25-year-old is an adult');
select is(private.is_teen('bbbbbbbb-0000-4000-8000-00000000000a'), false, 'a 25-year-old is not a teen');
select is(private.is_adult('bbbbbbbb-0000-4000-8000-00000000000c'), false, 'a 15-year-old is not an adult');
select is(private.is_teen('bbbbbbbb-0000-4000-8000-00000000000c'), true, 'a 15-year-old is a teen');

reset role;

select is(
  (select display_name from public.profiles where id = 'bbbbbbbb-0000-4000-8000-00000000000b'),
  'bob_b',
  'A''s update of B''s display_name changes nothing'
);

-- As a signed-out client.
select tests.authenticate_as_anon();

select is(
  public.is_display_name_available('ALICE_NEW'),
  false,
  'anon sees a taken name as unavailable, ignoring case'
);
select is(
  public.is_display_name_available('fresh_name'),
  true,
  'anon sees an unused name as available'
);
select throws_ok(
  $$select 1 from public.profile_private$$,
  '42501',
  null,
  'anon cannot read profile_private'
);

select * from finish();
rollback;
