-- Roles, removal, leaving, and deleting a study.
-- Decisions: docs/decisions/005-membership-and-invites.md,
-- docs/decisions/009-deletion-semantics.md

-- Shared invites

-- Issues a new shared invite and returns its code. Callers revoke the
-- active shared invite first: the partial unique index allows one per study.
create function private.issue_shared_invite(target_study_id uuid, creator_id uuid)
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  max_code_attempts constant integer := 5;
  violated_constraint text;
  new_code text;
begin
  for code_attempt in 1..max_code_attempts loop
    begin
      insert into public.invites (study_id, code, created_by)
      values (target_study_id, private.generate_invite_code(), creator_id)
      returning code into new_code;
      return new_code;
    exception
      when unique_violation then
        get stacked diagnostics violated_constraint = constraint_name;
        if violated_constraint <> 'invites_code_key' then
          raise;
        end if;
    end;
  end loop;

  raise exception 'invite_code_unavailable'
    using detail = 'Could not generate a unique invite code.';
end;
$$;

revoke execute on function private.issue_shared_invite(uuid, uuid) from public, anon, authenticated;

create or replace function public.create_study(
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
  caller_id constant uuid := (select auth.uid());
  study_name constant text := nullif(btrim(create_study.name), '');
  study_description constant text := nullif(btrim(create_study.description), '');
  study_contract constant text := nullif(btrim(create_study.social_contract), '');
  new_study_id uuid;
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

  perform private.issue_shared_invite(new_study_id, caller_id);

  return new_study_id;
end;
$$;

-- Permission checks

-- Returns the caller's id, or raises when the caller does not hold
-- `required_role` in the study. A `leader` requirement accepts admins.
create function private.require_study_role(target_study_id uuid, required_role text)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  caller_id constant uuid := (select auth.uid());
begin
  if caller_id is null then
    raise exception 'not_authenticated'
      using errcode = 'insufficient_privilege';
  end if;

  case required_role
    when 'admin' then
      if not private.is_study_admin(target_study_id) then
        raise exception 'admin_required'
          using errcode = 'insufficient_privilege';
      end if;
    when 'leader' then
      if not private.is_study_leader(target_study_id) then
        raise exception 'leader_required'
          using errcode = 'insufficient_privilege';
      end if;
    when 'member' then
      if not private.is_study_member(target_study_id) then
        raise exception 'not_a_member'
          using errcode = 'no_data_found';
      end if;
    else
      raise exception 'Unknown study role: %', required_role;
  end case;

  return caller_id;
end;
$$;

-- Locks a membership row for a role change and returns its role, or raises
-- not_a_member.
create function private.lock_member_role(target_study_id uuid, target_user_id uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  target_role text;
begin
  select member.role
  into target_role
  from public.study_members as member
  where member.study_id = target_study_id
    and member.user_id = target_user_id
  for update;

  if target_role is null then
    raise exception 'not_a_member'
      using errcode = 'no_data_found';
  end if;

  return target_role;
end;
$$;

revoke execute on function private.require_study_role(uuid, text) from public, anon, authenticated;
revoke execute on function private.lock_member_role(uuid, uuid) from public, anon, authenticated;

-- Leader and admin roles. Only admins change roles, and only adults lead.

create function public.grant_leader(study_id uuid, user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_study_role(grant_leader.study_id, 'admin');

  if private.lock_member_role(grant_leader.study_id, grant_leader.user_id) <> 'member' then
    raise exception 'invalid_target_role'
      using errcode = 'invalid_parameter_value';
  end if;

  if not private.is_adult(grant_leader.user_id) then
    raise exception 'adult_required'
      using errcode = 'insufficient_privilege';
  end if;

  update public.study_members as member
  set role = 'leader'
  where member.study_id = grant_leader.study_id
    and member.user_id = grant_leader.user_id;
end;
$$;

-- Admins are never revoked: admin status ends only by stepping down or leaving.
create function public.revoke_leader(study_id uuid, user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_study_role(revoke_leader.study_id, 'admin');

  if private.lock_member_role(revoke_leader.study_id, revoke_leader.user_id) <> 'leader' then
    raise exception 'invalid_target_role'
      using errcode = 'invalid_parameter_value';
  end if;

  update public.study_members as member
  set role = 'member'
  where member.study_id = revoke_leader.study_id
    and member.user_id = revoke_leader.user_id;
end;
$$;

create function public.grant_admin(study_id uuid, user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_study_role(grant_admin.study_id, 'admin');

  if private.lock_member_role(grant_admin.study_id, grant_admin.user_id) not in ('member', 'leader') then
    raise exception 'invalid_target_role'
      using errcode = 'invalid_parameter_value';
  end if;

  if not private.is_adult(grant_admin.user_id) then
    raise exception 'adult_required'
      using errcode = 'insufficient_privilege';
  end if;

  update public.study_members as member
  set role = 'admin'
  where member.study_id = grant_admin.study_id
    and member.user_id = grant_admin.user_id;
end;
$$;

-- The last-admin trigger raises last_admin when no other admin remains.
create function public.step_down_admin(study_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id constant uuid := private.require_study_role(step_down_admin.study_id, 'admin');
begin
  update public.study_members as member
  set role = 'leader'
  where member.study_id = step_down_admin.study_id
    and member.user_id = caller_id;
end;
$$;

-- Removal and rejoining

-- Removes a member, blocks them from rejoining, and rotates the shared
-- invite. Per-email invites stay valid; the removal row still blocks them.
create function public.remove_member(study_id uuid, user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id constant uuid := private.require_study_role(remove_member.study_id, 'leader');
begin
  -- Serializes concurrent removals, so each one rotates the invite the
  -- previous one issued.
  perform 1 from public.studies as study where study.id = remove_member.study_id for update;

  if private.lock_member_role(remove_member.study_id, remove_member.user_id) <> 'member' then
    raise exception 'invalid_target_role'
      using errcode = 'invalid_parameter_value';
  end if;

  delete from public.study_members as member
  where member.study_id = remove_member.study_id
    and member.user_id = remove_member.user_id;

  insert into public.study_removals (study_id, user_id, removed_by)
  values (remove_member.study_id, remove_member.user_id, caller_id);

  update public.invites as invite
  set revoked_at = pg_catalog.now()
  where invite.study_id = remove_member.study_id
    and invite.email is null
    and invite.revoked_at is null;

  perform private.issue_shared_invite(remove_member.study_id, caller_id);
end;
$$;

-- Lifts a removal. The user still needs a valid code to rejoin.
create function public.allow_rejoin(study_id uuid, user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_study_role(allow_rejoin.study_id, 'leader');

  delete from public.study_removals as removal
  where removal.study_id = allow_rejoin.study_id
    and removal.user_id = allow_rejoin.user_id;

  if not found then
    raise exception 'not_removed'
      using errcode = 'no_data_found';
  end if;
end;
$$;

-- Removed users share no study with the leaders, so the profiles policy
-- hides their names. This returns only what the removed list shows.
create function public.list_study_removals(study_id uuid)
returns table (user_id uuid, display_name text, removed_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_study_role(list_study_removals.study_id, 'leader');

  return query
  select removal.user_id, profile.display_name, removal.removed_at
  from public.study_removals as removal
  join public.profiles as profile on profile.id = removal.user_id
  where removal.study_id = list_study_removals.study_id
  order by removal.removed_at desc, profile.display_name;
end;
$$;

-- Leaving and deleting

-- Records no removal and keeps the invite. The last-admin trigger raises
-- last_admin when the caller is the only admin.
create function public.leave_study(study_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id constant uuid := private.require_study_role(leave_study.study_id, 'member');
begin
  delete from public.study_members as member
  where member.study_id = leave_study.study_id
    and member.user_id = caller_id;
end;
$$;

-- Members, invites, and removals cascade. Voice objects in Storage do not;
-- once voice exists (plan.md 6.1) the client removes them first.
create function public.delete_study(study_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_study_role(delete_study.study_id, 'admin');

  delete from public.studies as study
  where study.id = delete_study.study_id;
end;
$$;

revoke execute on function public.grant_leader(uuid, uuid) from public, anon;
revoke execute on function public.revoke_leader(uuid, uuid) from public, anon;
revoke execute on function public.grant_admin(uuid, uuid) from public, anon;
revoke execute on function public.step_down_admin(uuid) from public, anon;
revoke execute on function public.remove_member(uuid, uuid) from public, anon;
revoke execute on function public.allow_rejoin(uuid, uuid) from public, anon;
revoke execute on function public.list_study_removals(uuid) from public, anon;
revoke execute on function public.leave_study(uuid) from public, anon;
revoke execute on function public.delete_study(uuid) from public, anon;
grant execute on function public.grant_leader(uuid, uuid) to authenticated;
grant execute on function public.revoke_leader(uuid, uuid) to authenticated;
grant execute on function public.grant_admin(uuid, uuid) to authenticated;
grant execute on function public.step_down_admin(uuid) to authenticated;
grant execute on function public.remove_member(uuid, uuid) to authenticated;
grant execute on function public.allow_rejoin(uuid, uuid) to authenticated;
grant execute on function public.list_study_removals(uuid) to authenticated;
grant execute on function public.leave_study(uuid) to authenticated;
grant execute on function public.delete_study(uuid) to authenticated;
