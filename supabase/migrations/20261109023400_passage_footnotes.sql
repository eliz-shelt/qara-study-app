-- A passage that covers a verse the World English Bible omits is kept, and
-- readers see a footnote. Decision: docs/decisions/014-web-then-esv.md.

create table if not exists private.omitted_web_verses (
  verse_ref public.verse_ref primary key,
  citation text not null
    constraint omitted_web_verses_citation_not_blank
    check (citation = btrim(citation) and char_length(citation) between 1 and 40)
);

revoke all on private.omitted_web_verses from anon, authenticated;

insert into private.omitted_web_verses (verse_ref, citation)
values
  (42017036, 'Luke 17:36'),
  (44008037, 'Acts 8:37'),
  (44015034, 'Acts 15:34'),
  (44024007, 'Acts 24:7')
on conflict (verse_ref) do nothing;

create or replace function public.add_passage(
  session_id uuid,
  start_ref public.verse_ref,
  end_ref public.verse_ref
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  session_translation text;
  expected integer;
  stored integer;
  omitted integer;
  passage_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated'
      using errcode = 'insufficient_privilege';
  end if;

  if not private.can_lead_session(add_passage.session_id) then
    raise exception 'session_not_found'
      using errcode = 'no_data_found';
  end if;

  select session.translation into session_translation
  from public.sessions as session
  where session.id = add_passage.session_id;

  if session_translation is distinct from 'web' then
    raise exception 'translation_unavailable'
      using errcode = '0A000';
  end if;

  expected := private.count_verses(add_passage.start_ref, add_passage.end_ref);

  select count(*) into stored
  from public.scripture_verses as verse
  where verse.translation = session_translation
    and verse.verse_ref between add_passage.start_ref and add_passage.end_ref;

  select count(*) into omitted
  from private.omitted_web_verses as gap
  where gap.verse_ref between add_passage.start_ref and add_passage.end_ref;

  if stored + omitted <> expected then
    raise exception 'verse_not_found'
      using errcode = 'no_data_found';
  end if;

  insert into public.passages as passage (session_id, start_ref, end_ref)
  values (add_passage.session_id, add_passage.start_ref, add_passage.end_ref)
  returning passage.id into passage_id;

  return passage_id;
end;
$$;

revoke execute on function public.add_passage(uuid, public.verse_ref, public.verse_ref)
  from public, anon;
grant execute on function public.add_passage(uuid, public.verse_ref, public.verse_ref)
  to authenticated;

create or replace function public.session_footnotes(session_id uuid)
returns table (passage_id uuid, verse_ref integer, body text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.can_read_session(session_footnotes.session_id) then
    raise exception 'session_not_found'
      using errcode = 'no_data_found';
  end if;

  return query
  select passage.id,
    gap.verse_ref::integer,
    ('Some translations include ' || gap.citation || '.')::text
  from public.passages as passage
  join private.omitted_web_verses as gap
    on gap.verse_ref between passage.start_ref and passage.end_ref
  where passage.session_id = session_footnotes.session_id
  order by passage.sort, passage.id, gap.verse_ref;
end;
$$;

revoke execute on function public.session_footnotes(uuid) from public, anon;
grant execute on function public.session_footnotes(uuid) to authenticated;
