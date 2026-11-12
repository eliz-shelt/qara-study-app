-- Sessions, passages, resources, scripture text, publishing, and reading
-- verse text.
-- Decisions: docs/decisions/006-verse-identity.md, docs/decisions/014-web-then-esv.md
begin;
select plan(63);

-- Users: L (study admin), M (member), and X (outsider) are adults.
select tests.create_user(
  'ffffffff-0000-4000-8000-0000000000a1',
  'sessions-l@example.com',
  'sessions_leader',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'ffffffff-0000-4000-8000-0000000000c1',
  'sessions-m@example.com',
  'sessions_member',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);
select tests.create_user(
  'ffffffff-0000-4000-8000-0000000000f1',
  'sessions-x@example.com',
  'sessions_outsider',
  ((now() at time zone 'utc')::date - interval '30 years')::date
);

-- L creates the study and M joins it.
select tests.authenticate_as('ffffffff-0000-4000-8000-0000000000a1');
select set_config('tests.study_id', public.create_study('Sessions Study')::text, true);

reset role;
select set_config(
  'tests.code',
  (select code from public.invites where study_id = current_setting('tests.study_id')::uuid),
  true
);
select tests.authenticate_as('ffffffff-0000-4000-8000-0000000000c1');
select public.join_study(current_setting('tests.code'));

-- The leader writes a draft with resources.
reset role;
select tests.authenticate_as('ffffffff-0000-4000-8000-0000000000a1');

select lives_ok(
  $$insert into public.sessions (study_id, title)
    values (current_setting('tests.study_id')::uuid, 'Draft Session')$$,
  'a leader creates a draft session'
);
select set_config(
  'tests.session_id',
  (
    select id::text
    from public.sessions
    where study_id = current_setting('tests.study_id')::uuid
      and title = 'Draft Session'
  ),
  true
);
select is(
  (select status from public.sessions where id = current_setting('tests.session_id')::uuid),
  'draft',
  'a new session is a draft'
);
select is(
  (select translation from public.sessions where id = current_setting('tests.session_id')::uuid),
  'web',
  'a new session uses the World English Bible'
);
select lives_ok(
  $$with inserted as (
      insert into public.sessions (study_id, title)
      values (current_setting('tests.study_id')::uuid, 'Returned Session')
      returning id
    )
    select id from inserted$$,
  'a leader reads back a session it just inserted'
);
select throws_ok(
  $$insert into public.sessions (study_id, title, status)
    values (current_setting('tests.study_id')::uuid, 'Sneaky', 'published')$$,
  '42501',
  null,
  'a leader cannot insert a published session'
);
select throws_ok(
  $$update public.sessions set status = 'published'
    where id = current_setting('tests.session_id')::uuid$$,
  '42501',
  null,
  'a leader cannot update status directly'
);
select throws_ok(
  $$update public.sessions set translation = 'esv'
    where id = current_setting('tests.session_id')::uuid$$,
  '42501',
  null,
  'a leader cannot change a session translation'
);
select throws_ok(
  $$insert into public.sessions (study_id, title, translation)
    values (current_setting('tests.study_id')::uuid, 'Bad Translation', 'kjv')$$,
  '23514',
  null,
  'a session translation must be web or esv'
);
select lives_ok(
  $$insert into public.resources (session_id, type, body, sort)
    values (current_setting('tests.session_id')::uuid, 'text', 'What does light mean here?', 0)$$,
  'a leader adds a text resource'
);
select lives_ok(
  $$insert into public.resources (session_id, type, body, url, sort)
    values (current_setting('tests.session_id')::uuid, 'link', 'Background', 'https://example.com/john', 1)$$,
  'a leader adds a link resource with a label'
);
select throws_ok(
  $$insert into public.resources (session_id, type, body)
    values (current_setting('tests.session_id')::uuid, 'link', 'No url')$$,
  '23514',
  null,
  'a link resource without a url is rejected'
);
select throws_ok(
  $$insert into public.resources (session_id, type, body, url)
    values (current_setting('tests.session_id')::uuid, 'text', 'Note', 'https://example.com')$$,
  '23514',
  null,
  'a text resource with a url is rejected'
);

-- The World English Bible is already seeded. Passages are attached by
-- add_passage; these rows are inserted here as the test runner so the
-- visibility tests do not depend on that function.
reset role;

with inserted as (
  insert into public.passages (session_id, start_ref, end_ref, sort)
  values (current_setting('tests.session_id')::uuid, 43001001, 43001005, 0)
  returning id
)
select set_config('tests.first_passage_id', id::text, true) from inserted;

with inserted as (
  insert into public.passages (session_id, start_ref, end_ref, sort)
  values (current_setting('tests.session_id')::uuid, 43001050, 43002002, 1)
  returning id
)
select set_config('tests.second_passage_id', id::text, true) from inserted;

select throws_ok(
  $$insert into public.passages (session_id, start_ref, end_ref)
    values (current_setting('tests.session_id')::uuid, 43021025, 44001001)$$,
  '23514',
  null,
  'a passage whose refs span two books is rejected'
);
select throws_ok(
  $$insert into public.passages (session_id, start_ref, end_ref)
    values (current_setting('tests.session_id')::uuid, 43001005, 43001001)$$,
  '23514',
  null,
  'a passage that ends before it starts is rejected'
);
select throws_ok(
  $$insert into public.scripture_verses (translation, verse_ref, text)
    values ('web', 43000001, 'Chapter zero')$$,
  '23514',
  null,
  'a verse ref with chapter 0 is rejected'
);

-- The leader reads the draft and its verses in order.
select tests.authenticate_as('ffffffff-0000-4000-8000-0000000000a1');

select results_eq(
  $$select verse_ref from public.session_verses(current_setting('tests.session_id')::uuid)$$,
  $$values (43001001), (43001002), (43001003), (43001004), (43001005),
           (43001050), (43001051), (43002001), (43002002)$$,
  'a leader reads draft verses ordered by passage sort, then verse'
);
select is(
  (select count(*)::integer
   from public.session_verses(current_setting('tests.session_id')::uuid)
   where passage_id = current_setting('tests.second_passage_id')::uuid),
  4,
  'John 1:50-2:2 returns 4 verses across the chapter break'
);
select throws_ok(
  $$update public.passages set start_ref = 43001002
    where id = current_setting('tests.first_passage_id')::uuid$$,
  '42501',
  null,
  'a leader cannot change passage refs directly'
);
select throws_ok(
  $$insert into public.passages (session_id, start_ref, end_ref)
    values (current_setting('tests.session_id')::uuid, 43003001, 43003002)$$,
  '42501',
  null,
  'a leader cannot insert passages directly'
);
select throws_ok(
  $$select 1 from public.scripture_verses$$,
  '42501',
  null,
  'a leader cannot select scripture_verses directly'
);

-- A member sees nothing of a draft.
reset role;
select tests.authenticate_as('ffffffff-0000-4000-8000-0000000000c1');

select is_empty(
  $$select 1 from public.sessions where id = current_setting('tests.session_id')::uuid$$,
  'a member cannot read a draft session'
);
select is_empty(
  $$select 1 from public.passages where session_id = current_setting('tests.session_id')::uuid$$,
  'a member cannot read a draft session''s passages'
);
select is_empty(
  $$select 1 from public.resources where session_id = current_setting('tests.session_id')::uuid$$,
  'a member cannot read a draft session''s resources'
);
select throws_ok(
  $$select * from public.session_verses(current_setting('tests.session_id')::uuid)$$,
  'P0002',
  'session_not_found',
  'a member cannot read a draft session''s verses'
);
select throws_ok(
  $$select public.publish_session(current_setting('tests.session_id')::uuid)$$,
  'P0002',
  'session_not_found',
  'a member cannot publish a session'
);
select throws_ok(
  $$insert into public.sessions (study_id, title)
    values (current_setting('tests.study_id')::uuid, 'Member Session')$$,
  '42501',
  null,
  'a member cannot create a session'
);

-- The leader publishes.
reset role;
select tests.authenticate_as('ffffffff-0000-4000-8000-0000000000a1');

select lives_ok(
  $$select public.publish_session(current_setting('tests.session_id')::uuid)$$,
  'a leader publishes a session'
);
select is(
  (select status from public.sessions where id = current_setting('tests.session_id')::uuid),
  'published',
  'the session is published'
);

-- A member reads the published session but cannot change it.
reset role;
select tests.authenticate_as('ffffffff-0000-4000-8000-0000000000c1');

select isnt_empty(
  $$select 1 from public.sessions where id = current_setting('tests.session_id')::uuid$$,
  'a member reads a published session'
);
select is(
  (select count(*)::integer from public.resources
   where session_id = current_setting('tests.session_id')::uuid),
  2,
  'a member reads a published session''s resources'
);
select is(
  (select count(*)::integer
   from public.session_verses(current_setting('tests.session_id')::uuid)),
  9,
  'a member reads a published session''s verses'
);
select throws_ok(
  $$select 1 from public.scripture_verses$$,
  '42501',
  null,
  'a member cannot select scripture_verses directly'
);
select throws_ok(
  $$insert into public.resources (session_id, type, body)
    values (current_setting('tests.session_id')::uuid, 'text', 'Member note')$$,
  '42501',
  null,
  'a member cannot insert resources'
);
select throws_ok(
  $$insert into public.passages (session_id, start_ref, end_ref)
    values (current_setting('tests.session_id')::uuid, 43003001, 43003002)$$,
  '42501',
  null,
  'a member cannot insert passages'
);

delete from public.passages where session_id = current_setting('tests.session_id')::uuid;
delete from public.resources where session_id = current_setting('tests.session_id')::uuid;
update public.sessions set title = 'Renamed'
where id = current_setting('tests.session_id')::uuid;

reset role;
select is(
  (select count(*)::integer from public.passages
   where session_id = current_setting('tests.session_id')::uuid),
  2,
  'a member cannot delete passages'
);
select is(
  (select count(*)::integer from public.resources
   where session_id = current_setting('tests.session_id')::uuid),
  2,
  'a member cannot delete resources'
);
select is(
  (select title from public.sessions where id = current_setting('tests.session_id')::uuid),
  'Draft Session',
  'a member cannot rename a session'
);

-- An outsider reads nothing and cannot write.
select tests.authenticate_as('ffffffff-0000-4000-8000-0000000000f1');

select is_empty(
  $$select 1 from public.sessions where id = current_setting('tests.session_id')::uuid$$,
  'a non-member cannot read a published session'
);
select throws_ok(
  $$select * from public.session_verses(current_setting('tests.session_id')::uuid)$$,
  'P0002',
  'session_not_found',
  'a non-member gets an error from session_verses for a published session'
);
select throws_ok(
  $$insert into public.sessions (study_id, title)
    values (current_setting('tests.study_id')::uuid, 'Outsider Session')$$,
  '42501',
  null,
  'a non-member cannot create a session in another study'
);

-- Signed-out callers cannot read verses.
reset role;
select tests.authenticate_as_anon();

select throws_ok(
  $$select * from public.session_verses(current_setting('tests.session_id')::uuid)$$,
  '42501',
  null,
  'anon cannot call session_verses'
);

-- Leaders edit a published session. Removing a passage keeps its cached verses.
reset role;
select tests.authenticate_as('ffffffff-0000-4000-8000-0000000000a1');

select lives_ok(
  $$update public.passages set sort = 5
    where id = current_setting('tests.first_passage_id')::uuid$$,
  'a leader reorders a passage'
);
select results_eq(
  $$select verse_ref from public.session_verses(current_setting('tests.session_id')::uuid) limit 1$$,
  $$values (43001050)$$,
  'reordering changes verse order'
);
select lives_ok(
  $$delete from public.passages where id = current_setting('tests.second_passage_id')::uuid$$,
  'a leader removes a passage from a published session'
);

reset role;
select is(
  (select count(*)::integer from public.scripture_verses
   where translation = 'web'
     and verse_ref in (
       43001001, 43001002, 43001003, 43001004, 43001005,
       43001050, 43001051, 43002001, 43002002
     )),
  9,
  'removing a passage keeps its verses'
);
select is(
  (select count(*)::integer from public.scripture_verses where translation = 'web'),
  31099,
  'the World English Bible is seeded'
);
select is(
  (select text from public.scripture_verses
   where translation = 'web' and verse_ref = 64001015),
  'Peace be to you. The friends greet you. Greet the friends by name.',
  '3 John 15 is stored under the English verse number'
);
select is(
  (select text like 'Now to him who is able%'
   from public.scripture_verses
   where translation = 'web' and verse_ref = 45016025),
  true,
  'Romans 16:25 holds the doxology'
);

insert into public.scripture_verses (translation, verse_ref, text)
values ('esv', 43001001, 'ESV placeholder');

select tests.authenticate_as('ffffffff-0000-4000-8000-0000000000a1');
select lives_ok(
  $$insert into public.sessions (study_id, title)
    values (current_setting('tests.study_id')::uuid, 'WEB Session')$$,
  'a leader creates a session for add_passage'
);
select set_config(
  'tests.web_session_id',
  (
    select id::text
    from public.sessions
    where study_id = current_setting('tests.study_id')::uuid
      and title = 'WEB Session'
  ),
  true
);
select lives_ok(
  $$select public.add_passage(
    current_setting('tests.web_session_id')::uuid, 43001001, 43001005)$$,
  'a leader adds John 1:1-5'
);
select results_eq(
  $$select verse_ref from public.session_verses(current_setting('tests.web_session_id')::uuid)$$,
  $$values (43001001), (43001002), (43001003), (43001004), (43001005)$$,
  'add_passage returns John 1:1-5 in order'
);
select is(
  (select text from public.session_verses(current_setting('tests.web_session_id')::uuid)
   where verse_ref = 43001001),
  'In the beginning was the Word, and the Word was with God, and the Word was God.',
  'a web session reads the World English Bible, not the ESV row'
);
select throws_ok(
  $$select public.add_passage(
    current_setting('tests.web_session_id')::uuid, 43001052, 43001052)$$,
  '22023',
  'invalid_input',
  'John 1:52 is rejected'
);
select lives_ok(
  $$select public.add_passage(
    current_setting('tests.web_session_id')::uuid, 42017036, 42017036)$$,
  'a leader adds a verse the World English Bible omits'
);
select is(
  (select body from public.session_footnotes(current_setting('tests.web_session_id')::uuid)
   where verse_ref = 42017036),
  'Some translations include Luke 17:36.',
  'the passage footnotes an omitted verse'
);
select throws_ok(
  $$select public.add_passage(
    current_setting('tests.web_session_id')::uuid, 43021025, 44001001)$$,
  '22023',
  'invalid_input',
  'add_passage rejects a range that spans two books'
);
select lives_ok(
  $$insert into public.sessions (study_id, title, translation)
    values (current_setting('tests.study_id')::uuid, 'ESV Session', 'esv')$$,
  'a leader can record ESV as the session translation'
);
select throws_ok(
  $$select public.add_passage(
    (
      select id
      from public.sessions
      where study_id = current_setting('tests.study_id')::uuid
        and title = 'ESV Session'
    ),
    43001001,
    43001005)$$,
  '0A000',
  'translation_unavailable',
  'an ESV session cannot take a passage yet'
);

reset role;
delete from public.scripture_verses
where translation = 'web' and verse_ref = 43001003;
select tests.authenticate_as('ffffffff-0000-4000-8000-0000000000a1');
select throws_ok(
  $$select public.add_passage(
    current_setting('tests.web_session_id')::uuid, 43001001, 43001005)$$,
  'P0002',
  'verse_not_found',
  'a range missing a seeded verse is rejected'
);

reset role;
select tests.authenticate_as('ffffffff-0000-4000-8000-0000000000c1');
select throws_ok(
  $$select public.add_passage(
    current_setting('tests.web_session_id')::uuid, 43001001, 43001001)$$,
  'P0002',
  'session_not_found',
  'a member cannot add a passage'
);
select throws_ok(
  $$select * from public.session_footnotes(current_setting('tests.web_session_id')::uuid)$$,
  'P0002',
  'session_not_found',
  'a member cannot read footnotes on a draft session'
);

reset role;
select tests.authenticate_as_anon();
select throws_ok(
  $$select public.add_passage(
    current_setting('tests.web_session_id')::uuid, 43001001, 43001001)$$,
  '42501',
  null,
  'anon cannot add a passage'
);
select throws_ok(
  $$select * from public.session_footnotes(current_setting('tests.web_session_id')::uuid)$$,
  '42501',
  null,
  'anon cannot read passage footnotes'
);

select * from finish();
rollback;
