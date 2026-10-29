-- Proves the harness impersonates users, so later RLS tests can trust denials.
begin;
select plan(5);

select tests.create_user('aaaaaaaa-0000-4000-8000-000000000001', 'smoke-a@example.com', 'smoke_a');

select tests.authenticate_as('aaaaaaaa-0000-4000-8000-000000000001');

select is(
  current_user::text,
  'authenticated',
  'authenticate_as switches to the authenticated role'
);
select is(
  auth.uid(),
  'aaaaaaaa-0000-4000-8000-000000000001'::uuid,
  'as user A, auth.uid() returns A''s id'
);
select throws_ok(
  $$select tests.authenticate_as_anon()$$,
  '42501',
  null,
  'authenticated cannot call test helpers'
);

reset role;
select tests.authenticate_as_anon();

select is(current_user::text, 'anon', 'authenticate_as_anon switches to the anon role');
select is(auth.uid(), null, 'as anon, auth.uid() returns null');

select * from finish();
rollback;
