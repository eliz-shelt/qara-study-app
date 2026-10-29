-- Local-only test harness. `supabase db reset` loads this file on the local
-- stack; `npm run db:push` never sends it to the hosted project.
-- Decision: docs/decisions/002-rls-test-harness.md

create extension if not exists pgtap with schema extensions;

create schema if not exists tests;

-- Creates an Auth user with a fixed id so tests can assert on it. The
-- metadata matches what the sign-up form sends, so the sign-up trigger
-- creates the user's profile rows or rejects the user.
create or replace function tests.create_user(
  user_id uuid,
  email text,
  display_name text,
  birthdate date default '1990-01-01',
  accepted_social_contract boolean default true
)
returns uuid
language sql
as $$
  insert into auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at
  )
  values (
    '00000000-0000-0000-0000-000000000000',
    user_id,
    'authenticated',
    'authenticated',
    email,
    '{"provider": "email", "providers": ["email"]}',
    jsonb_build_object(
      'display_name', display_name,
      'birthdate', to_char(birthdate, 'YYYY-MM-DD'),
      'accepted_social_contract', accepted_social_contract
    ),
    now(),
    now()
  )
  returning id;
$$;

-- Impersonates a signed-in user until the transaction ends.
-- After this call the session runs as `authenticated` and cannot call other
-- `tests` helpers; run `reset role;` first.
create or replace function tests.authenticate_as(user_id uuid)
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', user_id, 'role', 'authenticated')::text,
    true
  );
  perform set_config('role', 'authenticated', true);
end;
$$;

-- Impersonates a signed-out client until the transaction ends.
create or replace function tests.authenticate_as_anon()
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '{"role": "anon"}', true);
  perform set_config('role', 'anon', true);
end;
$$;

-- Only `postgres` (the test runner) may use the helpers.
revoke all on schema tests from public, anon, authenticated, service_role;
revoke all on all functions in schema tests
  from public, anon, authenticated, service_role;
