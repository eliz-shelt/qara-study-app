-- Public wrapper so an Edge Function can ask, as the caller, whether that
-- caller leads a study. private.is_study_leader stays off the API. The
-- wrapper reads auth.uid() and writes nothing.

create function public.is_study_leader(target_study_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select private.is_study_leader(target_study_id);
$$;

revoke execute on function public.is_study_leader(uuid) from public, anon;
grant execute on function public.is_study_leader(uuid) to authenticated;
