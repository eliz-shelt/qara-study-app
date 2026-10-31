-- Studies, membership, invites, removals, and study creation.
-- Decisions: docs/decisions/005-membership-and-invites.md,
-- docs/decisions/009-deletion-semantics.md

-- Pure age thresholds, so tests can pass fixed dates
-- (docs/decisions/004-age-authority.md).

create function private.is_adult_on(birthdate date, on_date date)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select private.age_on(birthdate, on_date) >= 18;
$$;

create function private.is_teen_on(birthdate date, on_date date)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select private.age_on(birthdate, on_date) between 13 and 17;
$$;

revoke execute on function private.is_adult_on(date, date) from public, anon, authenticated;
revoke execute on function private.is_teen_on(date, date) from public, anon, authenticated;

create or replace function private.is_adult(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select private.is_adult_on(birthdate, private.utc_today())
      from public.profile_private
      where user_id = target_user_id
    ),
    false
  );
$$;

create or replace function private.is_teen(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select private.is_teen_on(birthdate, private.utc_today())
      from public.profile_private
      where user_id = target_user_id
    ),
    false
  );
$$;

-- Tables

create table public.studies (
  id uuid primary key default gen_random_uuid(),
  name text not null
    constraint studies_name_length
    check (name = btrim(name) and char_length(name) between 1 and 100),
  description text
    constraint studies_description_length
    check (char_length(btrim(description)) between 1 and 1000),
  social_contract text
    constraint studies_social_contract_length
    check (char_length(btrim(social_contract)) between 1 and 4000),
  created_at timestamptz not null default now()
);

create table public.study_members (
  study_id uuid not null references public.studies (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member'
    constraint study_members_role
    check (role in ('member', 'leader', 'admin')),
  contract_acknowledged_at timestamptz,
  joined_at timestamptz not null default now(),
  primary key (study_id, user_id)
);

create index study_members_user_id_idx on public.study_members (user_id);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references public.studies (id) on delete cascade,
  code text not null unique
    constraint invites_code_format
    check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  email text
    constraint invites_email_format
    check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+$'),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz
    constraint invites_expires_after_created
    check (expires_at > created_at),
  revoked_at timestamptz
);

create index invites_study_id_idx on public.invites (study_id);

-- A study has at most one active shared invite.
create unique index invites_one_shared_per_study
  on public.invites (study_id)
  where email is null and revoked_at is null;

create table public.study_removals (
  study_id uuid not null references public.studies (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  removed_by uuid references auth.users (id) on delete set null,
  removed_at timestamptz not null default now(),
  primary key (study_id, user_id)
);

-- Grants: clients only read. Security-definer RPCs make every change.

revoke all on public.studies, public.study_members, public.invites, public.study_removals
  from anon, authenticated;
grant select on public.studies, public.study_members, public.invites, public.study_removals
  to authenticated;

-- Membership helpers. Policies call these instead of querying study_members,
-- which would recurse.

create function private.is_study_member(target_study_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.study_members
    where study_id = target_study_id
      and user_id = (select auth.uid())
  );
$$;

create function private.is_study_leader(target_study_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.study_members
    where study_id = target_study_id
      and user_id = (select auth.uid())
      and role in ('leader', 'admin')
  );
$$;

create function private.is_study_admin(target_study_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.study_members
    where study_id = target_study_id
      and user_id = (select auth.uid())
      and role = 'admin'
  );
$$;

create function private.shares_study_with(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.study_members as mine
    join public.study_members as theirs on theirs.study_id = mine.study_id
    where mine.user_id = (select auth.uid())
      and theirs.user_id = target_user_id
  );
$$;

revoke execute on function private.is_study_member(uuid) from public, anon;
revoke execute on function private.is_study_leader(uuid) from public, anon;
revoke execute on function private.is_study_admin(uuid) from public, anon;
revoke execute on function private.shares_study_with(uuid) from public, anon;
grant execute on function private.is_study_member(uuid) to authenticated;
grant execute on function private.is_study_leader(uuid) to authenticated;
grant execute on function private.is_study_admin(uuid) to authenticated;
grant execute on function private.shares_study_with(uuid) to authenticated;

-- Row-level security

alter table public.studies enable row level security;
alter table public.study_members enable row level security;
alter table public.invites enable row level security;
alter table public.study_removals enable row level security;

create policy "Members read their studies"
on public.studies
for select
to authenticated
using (private.is_study_member(id));

create policy "Members read their study's members"
on public.study_members
for select
to authenticated
using (private.is_study_member(study_id));

create policy "Leaders read their study's invites"
on public.invites
for select
to authenticated
using (private.is_study_leader(study_id));

create policy "Leaders read their study's removals"
on public.study_removals
for select
to authenticated
using (private.is_study_leader(study_id));

create policy "Co-members read each other's profiles"
on public.profiles
for select
to authenticated
using (private.shares_study_with(id));

-- Last admin. Foreign-key cascades run after the study row is deleted, so
-- deleting a study is not blocked. Locking the study row serializes two
-- admins leaving at once.

create function private.guard_last_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role <> 'admin'
    or (tg_op = 'UPDATE' and new.role = 'admin' and new.study_id = old.study_id) then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  perform 1 from public.studies where id = old.study_id for update;

  if found and not exists (
    select 1
    from public.study_members
    where study_id = old.study_id
      and role = 'admin'
      and user_id <> old.user_id
  ) then
    raise exception 'last_admin'
      using detail = 'Every study needs at least one admin.';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke execute on function private.guard_last_admin() from public, anon, authenticated;

create trigger guard_last_admin
before delete or update on public.study_members
for each row
execute function private.guard_last_admin();

-- Invite codes: 8 characters from a 32-character alphabet (no O, 0, I, 1).
-- 256 is a multiple of 32, so each byte maps to a character without bias.

create function private.generate_invite_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  random_bytes constant bytea := extensions.gen_random_bytes(8);
  code text := '';
begin
  for byte_index in 0..7 loop
    code := code || substr(alphabet, (get_byte(random_bytes, byte_index) % 32) + 1, 1);
  end loop;
  return code;
end;
$$;

revoke execute on function private.generate_invite_code() from public, anon, authenticated;

-- Study creation

create function public.create_study(
  name text,
  description text default null,
  social_contract text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  max_code_attempts constant integer := 5;
  caller_id constant uuid := (select auth.uid());
  study_name constant text := nullif(btrim(create_study.name), '');
  study_description constant text := nullif(btrim(create_study.description), '');
  study_contract constant text := nullif(btrim(create_study.social_contract), '');
  new_study_id uuid;
  code_attempt integer := 0;
begin
  if caller_id is null then
    raise exception 'not_authenticated'
      using errcode = 'insufficient_privilege';
  end if;

  if not private.is_adult(caller_id) then
    raise exception 'adult_required'
      using errcode = 'insufficient_privilege';
  end if;

  if study_name is null then
    raise exception 'study_name_required'
      using errcode = 'invalid_parameter_value';
  end if;

  insert into public.studies (name, description, social_contract)
  values (study_name, study_description, study_contract)
  returning id into new_study_id;

  insert into public.study_members (study_id, user_id, role, contract_acknowledged_at)
  values (
    new_study_id,
    caller_id,
    'admin',
    case when study_contract is not null then pg_catalog.now() end
  );

  loop
    code_attempt := code_attempt + 1;
    begin
      insert into public.invites (study_id, code, created_by)
      values (new_study_id, private.generate_invite_code(), caller_id);
      exit;
    exception
      when unique_violation then
        if code_attempt >= max_code_attempts then
          raise exception 'invite_code_unavailable'
            using detail = 'Could not generate a unique invite code.';
        end if;
    end;
  end loop;

  return new_study_id;
end;
$$;

revoke execute on function public.create_study(text, text, text) from public, anon;
grant execute on function public.create_study(text, text, text) to authenticated;
