-- Profiles, private age and consent facts, and atomic sign-up.
-- Decision: docs/decisions/003-profiles-and-sign-up.md

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Tables

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null
    constraint profiles_display_name_format
    check (display_name ~ '^[A-Za-z0-9_-]{3,30}$')
);

create unique index profiles_display_name_lower_key
  on public.profiles (lower(display_name));

create table public.profile_private (
  user_id uuid primary key references auth.users (id) on delete cascade,
  birthdate date not null,
  social_contract_accepted_at timestamptz not null
);

-- Grants: only the trigger inserts rows, and only display_name is editable.

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

revoke all on public.profile_private from anon, authenticated;
grant select on public.profile_private to authenticated;

-- Row-level security

alter table public.profiles enable row level security;
alter table public.profile_private enable row level security;

create policy "Users read their own profile"
on public.profiles
for select
to authenticated
using (id = (select auth.uid()));

create policy "Users update their own profile"
on public.profiles
for update
to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

create policy "Users read their own private profile"
on public.profile_private
for select
to authenticated
using (user_id = (select auth.uid()));

-- Age rules. Calendar dates are UTC (docs/decisions/004-age-authority.md).

create function private.age_on(birthdate date, on_date date)
returns integer
language sql
immutable
set search_path = ''
as $$
  select extract(year from pg_catalog.age(on_date, birthdate))::integer;
$$;

create function private.utc_today()
returns date
language sql
stable
set search_path = ''
as $$
  select (pg_catalog.now() at time zone 'utc')::date;
$$;

create function private.is_adult(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select private.age_on(birthdate, private.utc_today()) >= 18
      from public.profile_private
      where user_id = target_user_id
    ),
    false
  );
$$;

create function private.is_teen(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select private.age_on(birthdate, private.utc_today()) between 13 and 17
      from public.profile_private
      where user_id = target_user_id
    ),
    false
  );
$$;

revoke execute on function private.age_on(date, date) from public, anon, authenticated;
revoke execute on function private.utc_today() from public, anon, authenticated;
revoke execute on function private.is_adult(uuid) from public, anon;
revoke execute on function private.is_teen(uuid) from public, anon;
grant execute on function private.is_adult(uuid) to authenticated;
grant execute on function private.is_teen(uuid) to authenticated;

-- Sign-up form check. Reveals only whether a name is taken.

create function public.is_display_name_available(name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select name is not null
    and not exists (
      select 1
      from public.profiles
      where lower(display_name) = lower(name)
    );
$$;

revoke execute on function public.is_display_name_available(text) from public, anon, authenticated;
grant execute on function public.is_display_name_available(text) to anon, authenticated;

-- Atomic sign-up. Raising here rolls back the auth.users insert, so a
-- rejected sign-up leaves no account. This is the only reader of
-- user_metadata: users can edit it after sign-up.

create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  metadata constant jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  requested_name constant text := metadata ->> 'display_name';
  raw_birthdate constant text := metadata ->> 'birthdate';
  parsed_birthdate date;
begin
  if raw_birthdate is null or raw_birthdate !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'Birthdate must be a valid YYYY-MM-DD date'
      using errcode = 'invalid_datetime_format';
  end if;

  begin
    parsed_birthdate := raw_birthdate::date;
  exception
    when others then
      raise exception 'Birthdate must be a valid YYYY-MM-DD date'
        using errcode = 'invalid_datetime_format';
  end;

  if private.age_on(parsed_birthdate, private.utc_today()) < 13 then
    raise exception 'Users must be 13 or older'
      using errcode = 'check_violation';
  end if;

  if metadata -> 'accepted_social_contract' is distinct from 'true'::jsonb then
    raise exception 'The Social Contract must be accepted'
      using errcode = 'check_violation';
  end if;

  if requested_name is null or requested_name !~ '^[A-Za-z0-9_-]{3,30}$' then
    raise exception 'Display name must be 3 to 30 letters, numbers, underscores, or hyphens'
      using errcode = 'check_violation';
  end if;

  if not public.is_display_name_available(requested_name) then
    raise exception 'Display name is taken'
      using errcode = 'unique_violation';
  end if;

  insert into public.profiles (id, display_name)
  values (new.id, requested_name);

  insert into public.profile_private (user_id, birthdate, social_contract_accepted_at)
  values (new.id, parsed_birthdate, pg_catalog.now());

  return new;
end;
$$;

revoke execute on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
after insert on auth.users
for each row
execute function private.handle_new_user();
