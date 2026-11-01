-- Invite preview and joining a study by code.
-- Decision: docs/decisions/005-membership-and-invites.md

-- Returns the study for a usable invite code, or raises invalid_invite.
-- Unknown, revoked, and expired codes raise the same error, so a caller
-- cannot tell which codes once existed.
create function private.study_for_invite_code(invite_code text)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  found_study_id uuid;
begin
  select invite.study_id
  into found_study_id
  from public.invites as invite
  where invite.code = upper(btrim(invite_code))
    and invite.revoked_at is null
    and (invite.expires_at is null or invite.expires_at > pg_catalog.now());

  if found_study_id is null then
    raise exception 'invalid_invite'
      using errcode = 'no_data_found';
  end if;

  return found_study_id;
end;
$$;

revoke execute on function private.study_for_invite_code(text) from public, anon, authenticated;

-- Shows what a person agrees to before joining: the study name and its
-- Study Social Contract. Nothing else about the study is revealed.
create function public.preview_invite(code text)
returns table (name text, social_contract text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  invited_study_id constant uuid := private.study_for_invite_code(preview_invite.code);
begin
  return query
  select study.name, study.social_contract
  from public.studies as study
  where study.id = invited_study_id;
end;
$$;

revoke execute on function public.preview_invite(text) from public;
grant execute on function public.preview_invite(text) to anon, authenticated;

-- Adds the caller to the invite's study as a member. The Study Social
-- Contract is checked only here, so a contract added later does not block
-- existing members.
create function public.join_study(code text, acknowledged_contract boolean default false)
returns table (study_id uuid, status text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id constant uuid := (select auth.uid());
  invited_study_id uuid;
  study_contract text;
  inserted_count integer;
begin
  if caller_id is null then
    raise exception 'not_authenticated'
      using errcode = 'insufficient_privilege';
  end if;

  if not exists (select 1 from public.profiles where id = caller_id) then
    raise exception 'profile_required'
      using errcode = 'insufficient_privilege';
  end if;

  invited_study_id := private.study_for_invite_code(join_study.code);

  if exists (
    select 1
    from public.study_removals as removal
    where removal.study_id = invited_study_id
      and removal.user_id = caller_id
  ) then
    raise exception 'removed_from_study'
      using errcode = 'insufficient_privilege';
  end if;

  if exists (
    select 1
    from public.study_members as member
    where member.study_id = invited_study_id
      and member.user_id = caller_id
  ) then
    return query select invited_study_id, 'already_member'::text;
    return;
  end if;

  select study.social_contract
  into study_contract
  from public.studies as study
  where study.id = invited_study_id;

  if study_contract is not null and acknowledged_contract is not true then
    raise exception 'contract_required'
      using errcode = 'invalid_parameter_value';
  end if;

  -- A concurrent join by the same user lands here as a conflict.
  insert into public.study_members (study_id, user_id, role, contract_acknowledged_at)
  values (
    invited_study_id,
    caller_id,
    'member',
    case when study_contract is not null then pg_catalog.now() end
  )
  on conflict on constraint study_members_pkey do nothing;

  get diagnostics inserted_count = row_count;

  return query
  select
    invited_study_id,
    case when inserted_count = 1 then 'joined' else 'already_member' end;
end;
$$;

revoke execute on function public.join_study(text, boolean) from public, anon;
grant execute on function public.join_study(text, boolean) to authenticated;
