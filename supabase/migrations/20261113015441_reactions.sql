-- One reaction per member per verse. Counts come from reaction_counts.
-- There is no view: a view would either bypass RLS or hide other members'
-- rows. Decisions: docs/decisions/008-reaction-counts.md,
-- docs/decisions/006-verse-identity.md, docs/decisions/009-deletion-semantics.md.

-- Tables

-- verse_ref is not a foreign key. Removing a passage keeps the row, and
-- reaction_counts includes it again when a passage covers that verse.
create table public.reactions (
  session_id uuid not null references public.sessions (id) on delete cascade,
  verse_ref public.verse_ref not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null
    constraint reactions_type
    check (type in ('happy', 'sad', 'angry', 'confused', 'curious')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (session_id, verse_ref, user_id)
);

create index reactions_user_id_idx on public.reactions (user_id);

-- Grants. Clients may change only the type after insert.

revoke all on public.reactions from anon, authenticated;

grant select on public.reactions to authenticated;
grant insert (session_id, verse_ref, user_id, type) on public.reactions to authenticated;
grant update (type) on public.reactions to authenticated;
grant delete on public.reactions to authenticated;

-- Row-level security

alter table public.reactions enable row level security;

-- Own rows stay readable after a passage is removed, so the caller can still
-- see the choice they made. Counts omit that verse until it is covered again.
create policy "Members read their own reactions"
on public.reactions
for select
to authenticated
using (user_id = (select auth.uid()));

-- can_post_in_session is the published-session membership check.
create policy "Members react on covered verses of published sessions"
on public.reactions
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and private.can_post_in_session(session_id)
  and private.session_covers(session_id, verse_ref)
);

create policy "Members change their reaction on a covered verse"
on public.reactions
for update
to authenticated
using (
  user_id = (select auth.uid())
  and private.can_post_in_session(session_id)
  and private.session_covers(session_id, verse_ref)
)
with check (
  user_id = (select auth.uid())
  and private.can_post_in_session(session_id)
  and private.session_covers(session_id, verse_ref)
);

create policy "Members clear their reaction on a covered verse"
on public.reactions
for delete
to authenticated
using (
  user_id = (select auth.uid())
  and private.can_post_in_session(session_id)
  and private.session_covers(session_id, verse_ref)
);

-- Edit time

create trigger set_updated_at
before update on public.reactions
for each row
execute function private.set_updated_at();

-- Counts. Membership is checked here because the function reads every row.

create function public.reaction_counts(session_id uuid)
returns table (verse_ref integer, type text, count bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.can_post_in_session(reaction_counts.session_id) then
    raise exception 'session_not_found'
      using errcode = 'no_data_found';
  end if;

  return query
  select
    reaction.verse_ref::integer,
    reaction.type,
    pg_catalog.count(*)::bigint
  from public.reactions as reaction
  where reaction.session_id = reaction_counts.session_id
    and private.session_covers(reaction.session_id, reaction.verse_ref)
  group by reaction.verse_ref, reaction.type
  order by reaction.verse_ref, reaction.type;
end;
$$;

revoke execute on function public.reaction_counts(uuid) from public, anon;
grant execute on function public.reaction_counts(uuid) to authenticated;
