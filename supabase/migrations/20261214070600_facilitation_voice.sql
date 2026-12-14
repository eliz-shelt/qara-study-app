-- A voice-only post has an empty body. The summary names that, and names a
-- removed post, so either one can be read instead of failing the payload.

-- Leaders-only evidence for one session. The verse list is ordered by how much
-- interaction it carries. It has no score and no rank. Reaction totals are
-- type and count only. Decisions: docs/decisions/008-reaction-counts.md,
-- docs/decisions/009-deletion-semantics.md.

create or replace function public.facilitation_summary(session_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  target_study_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated'
      using errcode = 'insufficient_privilege';
  end if;

  select session.study_id into target_study_id
  from public.sessions as session
  where session.id = facilitation_summary.session_id
    and private.is_study_leader(session.study_id);

  if target_study_id is null then
    raise exception 'session_not_found'
      using errcode = 'no_data_found';
  end if;

  return (
    with covered as (
      select distinct verse.verse_ref
      from public.passages as passage
      join public.sessions as session
        on session.id = passage.session_id
      join public.scripture_verses as verse
        on verse.translation = session.translation
        and verse.verse_ref between passage.start_ref and passage.end_ref
      where passage.session_id = facilitation_summary.session_id
    ),
    post_counts as (
      select
        covered.verse_ref,
        count(post.id) filter (where post.kind = 'comment')::integer as comment_count,
        count(post.id) filter (where post.kind = 'question')::integer as question_count
      from covered
      left join public.posts as post
        on post.session_id = facilitation_summary.session_id
        and post.is_public
        and covered.verse_ref between post.start_ref and post.end_ref
      group by covered.verse_ref
    ),
    reaction_by_type as (
      select reaction.verse_ref, reaction.type, count(*)::integer as count
      from public.reactions as reaction
      join covered
        on covered.verse_ref = reaction.verse_ref
      where reaction.session_id = facilitation_summary.session_id
      group by reaction.verse_ref, reaction.type
    ),
    verse_rows as (
      select
        covered.verse_ref,
        post_counts.comment_count,
        post_counts.question_count,
        coalesce(sum(reaction_by_type.count), 0)::integer as reaction_count,
        coalesce(
          jsonb_agg(
            jsonb_build_object(
              'type', reaction_by_type.type,
              'count', reaction_by_type.count
            )
            order by reaction_by_type.type
          ) filter (where reaction_by_type.type is not null),
          '[]'::jsonb
        ) as reactions
      from covered
      join post_counts
        on post_counts.verse_ref = covered.verse_ref
      left join reaction_by_type
        on reaction_by_type.verse_ref = covered.verse_ref
      group by
        covered.verse_ref,
        post_counts.comment_count,
        post_counts.question_count
    )
    select jsonb_build_object(
      'verses', coalesce(
        (
          select jsonb_agg(
            jsonb_build_object(
              'verse_ref', verse_row.verse_ref,
              'comment_count', verse_row.comment_count,
              'question_count', verse_row.question_count,
              'reaction_count', verse_row.reaction_count,
              'reactions', verse_row.reactions
            )
            order by
              (
                verse_row.comment_count
                + verse_row.question_count
                + verse_row.reaction_count
              ) desc,
              verse_row.verse_ref
          )
          from verse_rows as verse_row
        ),
        '[]'::jsonb
      ),
      'public_items', coalesce(
        (
          select jsonb_agg(grouped.item order by grouped.start_ref)
          from (
            select
              post.start_ref,
              jsonb_build_object(
                'verse_ref', post.start_ref,
                'posts', jsonb_agg(
                  jsonb_build_object(
                    'id', post.id,
                    'kind', post.kind,
                    'body', post.body,
                    'voice', post.audio_path is not null,
                    'deleted', post.deleted_at is not null,
                    'display_name', coalesce(profile.display_name, 'Former member'),
                    'user_id', post.author_id,
                    'start_ref', post.start_ref,
                    'end_ref', post.end_ref
                  )
                  order by post.created_at, post.id
                )
              ) as item
            from public.posts as post
            left join public.profiles as profile
              on profile.id = post.author_id
            where post.session_id = facilitation_summary.session_id
              and post.is_public
            group by post.start_ref
          ) as grouped
        ),
        '[]'::jsonb
      ),
      'private_questions', coalesce(
        (
          select jsonb_agg(
            jsonb_build_object(
              'id', post.id,
              'body', post.body,
              'voice', post.audio_path is not null,
              'deleted', post.deleted_at is not null,
              'display_name', coalesce(profile.display_name, 'Former member'),
              'user_id', post.author_id,
              'start_ref', post.start_ref,
              'end_ref', post.end_ref,
              'active', member.user_id is not null
            )
            order by post.start_ref, post.created_at, post.id
          )
          from public.posts as post
          left join public.profiles as profile
            on profile.id = post.author_id
          left join public.study_members as member
            on member.study_id = target_study_id
            and member.user_id = post.author_id
          where post.session_id = facilitation_summary.session_id
            and post.kind = 'question'
            and not post.is_public
        ),
        '[]'::jsonb
      ),
      'members_with_posts', coalesce(
        (
          select jsonb_agg(
            jsonb_build_object(
              'user_id', member.user_id,
              'display_name', profile.display_name
            )
            order by profile.display_name, member.user_id
          )
          from public.study_members as member
          join public.profiles as profile
            on profile.id = member.user_id
          where member.study_id = target_study_id
            and exists (
              select 1
              from public.posts as post
              where post.session_id = facilitation_summary.session_id
                and post.author_id = member.user_id
                and post.kind in ('comment', 'question')
            )
        ),
        '[]'::jsonb
      ),
      'members_without_posts', coalesce(
        (
          select jsonb_agg(
            jsonb_build_object(
              'user_id', member.user_id,
              'display_name', profile.display_name
            )
            order by profile.display_name, member.user_id
          )
          from public.study_members as member
          join public.profiles as profile
            on profile.id = member.user_id
          where member.study_id = target_study_id
            and not exists (
              select 1
              from public.posts as post
              where post.session_id = facilitation_summary.session_id
                and post.author_id = member.user_id
                and post.kind in ('comment', 'question')
            )
        ),
        '[]'::jsonb
      )
    )
  );
end;
$$;

revoke execute on function public.facilitation_summary(uuid) from public, anon;
grant execute on function public.facilitation_summary(uuid) to authenticated;
