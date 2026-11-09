"use strict";

const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const ROOT = join(__dirname, "..");
const BOOKS_PATH = join(ROOT, "supabase/functions/_shared/bible/books.ts");

/**
 * Verse numbers that exist in our versification and have no World English
 * Bible text. The Classic edition omits these readings and keeps the number.
 *
 * @type {readonly string[]}
 */
const EXPECTED_MISSING = ["Luke 17:36", "Acts 8:37", "Acts 15:34", "Acts 24:7"];

/**
 * World English Bible Classic prints the Romans doxology at 14:24–26.
 * Our verse numbers, which follow English Standard Version versification,
 * place that doxology at 16:25–27.
 *
 * @type {ReadonlyMap<string, { chapter: number, verse: number }>}
 */
const RETARGET = new Map([
  ["Romans 14:24", { chapter: 16, verse: 25 }],
  ["Romans 14:25", { chapter: 16, verse: 26 }],
  ["Romans 14:26", { chapter: 16, verse: 27 }],
]);

/**
 * One verse from a source edition.
 *
 * @typedef {object} SourceVerse
 * @property {number} number - Verse number in the source edition.
 * @property {string} text - Verse text, which may include line breaks.
 * @property {number} [splitAt] - Offset where the next verse number begins.
 */

/**
 * One chapter from a source edition.
 *
 * @typedef {object} SourceChapter
 * @property {number} number - Chapter number.
 * @property {SourceVerse[]} verses - Verses in order.
 */

/**
 * One book from a source edition, named as in `books.ts`.
 *
 * @typedef {object} SourceBook
 * @property {string} name - Protestant canon name.
 * @property {SourceChapter[]} chapters - Chapters in order.
 */

/**
 * A verse stored under our verse numbers.
 *
 * @typedef {object} ScriptureRow
 * @property {number} verseRef - Encoded `BBCCCVVV` reference.
 * @property {string} text - One line of plain text.
 */

/**
 * The result of aligning a source edition to our verse numbers.
 *
 * @typedef {object} AlignedScripture
 * @property {ScriptureRow[]} rows - Verses that have text, in reference order.
 * @property {string[]} missing - Valid references the source does not contain.
 */

/**
 * Reads the Protestant verse counts from `books.ts`.
 *
 * @returns {Array<[string, number[]]>} Book name and per-chapter verse counts.
 */
function readBookData() {
  const source = readFileSync(BOOKS_PATH, "utf8");
  const start = source.indexOf("[", source.indexOf("= ["));
  const end = source.indexOf("\n];", start);
  const arrayText = source.slice(start, end + 2);
  return Function(`"use strict"; return (${arrayText});`)();
}

/**
 * Encodes a verse as `BBCCCVVV`.
 *
 * @param {number} book - Book number, Genesis = 1.
 * @param {number} chapter - Chapter number.
 * @param {number} verse - Verse number.
 * @returns {number} The encoded reference.
 */
function encodeVerseRef(book, chapter, verse) {
  return book * 1_000_000 + chapter * 1_000 + verse;
}

/**
 * Collapses line breaks and repeated spaces so a verse is one plain line.
 *
 * @param {string} text - Source verse text.
 * @returns {string} The collapsed text, or an empty string when there is none.
 */
function plainVerseText(text) {
  return text.replace(/\s+/g, " ").trim();
}

/**
 * Keeps paragraph and line breaks, and collapses other whitespace.
 * Trailing breaks stay, so a passage can trim them when the next verse is absent.
 *
 * @param {string} text - Source verse text.
 * @returns {string} Text with breaks preserved.
 */
function preserveBreaks(text) {
  return text
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n");
}

/**
 * The break characters a source line break stores on the preceding verse.
 *
 * @param {{ paragraph?: string }} item - A helloao line break.
 * @returns {string} A blank line for a paragraph, or one line break for poetry.
 */
function breakSuffix(item) {
  if (
    item.paragraph === "p" ||
    item.paragraph === "m" ||
    item.paragraph === "pi1" ||
    item.paragraph === "mi"
  ) {
    return "\n\n";
  }
  return "\n";
}

/**
 * A poem line at the start of a verse is a break after the verse before it.
 *
 * @param {Record<string, unknown>} item - A helloao verse.
 * @returns {boolean} True when the verse opens on a new poetry line.
 */
function verseStartsWithPoem(item) {
  if (!Array.isArray(item.content)) {
    return false;
  }
  for (const part of item.content) {
    if (typeof part === "string") {
      return false;
    }
    if (!part || typeof part !== "object") {
      continue;
    }
    if (part.noteId != null && part.text == null) {
      continue;
    }
    if (part.lineBreak === true) {
      return false;
    }
    if (typeof part.text === "string") {
      return part.poem != null && part.descriptive !== true;
    }
  }
  return false;
}
/**
 * Turns one verse's content into text, keeping breaks inside the verse.
 *
 * @param {Record<string, unknown>} item - A helloao verse.
 * @returns {string} The verse text.
 */
function renderVerseText(item) {
  if (!Array.isArray(item.content)) {
    return String(item.text ?? "");
  }
  let text = "";
  let atBreak = false;
  for (const part of item.content) {
    if (typeof part === "string") {
      text += part;
      atBreak = false;
      continue;
    }
    if (!part || typeof part !== "object") {
      continue;
    }
    if (part.noteId != null && part.text == null) {
      if (text.length > 0 && !/\s$/u.test(text)) {
        text += " ";
      }
      continue;
    }
    if (part.lineBreak === true) {
      text += breakSuffix(part);
      atBreak = true;
      continue;
    }
    if (typeof part.text === "string") {
      if (part.descriptive === true) {
        // Psalm 119 stores the next letter on the previous stanza, with no space.
        text += part.text;
        atBreak = false;
        continue;
      }
      if (
        part.poem != null &&
        text.length > 0 &&
        !atBreak &&
        !text.endsWith("\n")
      ) {
        text += "\n";
      }
      text += part.text;
      atBreak = false;
    }
  }
  return text;
}

/**
 * Turns the helloao complete-simple document into source books.
 * The 3 John paragraph break is the English Standard Version's verse 15.
 *
 * @param {{ books: Array<Record<string, unknown>> }} document - API document.
 * @returns {SourceBook[]} The 66 Protestant books in canon order.
 */
function loadHelloAoBooks(document) {
  const books = document.books
    .filter((book) => Number(book.order) >= 1 && Number(book.order) <= 66)
    .sort((left, right) => Number(left.order) - Number(right.order));

  return books.map((book) => ({
    name: String(book.commonName),
    chapters: /** @type {Array<Record<string, unknown>>} */ (book.chapters).map(
      (chapter) => {
        const body =
          /** @type {{ number: number, content: Array<Record<string, unknown>> }} */ (
            chapter.chapter
          );
        return {
          number: body.number,
          verses: versesFromContent(book, body.number, body.content),
        };
      },
    ),
  }));
}

/**
 * Reads verses in chapter order and stores each following break on the verse
 * before it.
 *
 * @param {Record<string, unknown>} book - helloao book.
 * @param {number} chapterNumber - Chapter number.
 * @param {Array<Record<string, unknown>>} content - Chapter content.
 * @returns {SourceVerse[]} Verses with their trailing breaks.
 */
function versesFromContent(book, chapterNumber, content) {
  /** @type {SourceVerse[]} */
  const verses = [];
  for (const item of content) {
    if (item.type === "line_break") {
      const current = verses.at(-1);
      if (current && current.splitAt == null) {
        current.text += breakSuffix(item);
      }
      continue;
    }
    if (item.type !== "verse") {
      continue;
    }
    const previous = verses.at(-1);
    if (previous && verseStartsWithPoem(item) && !/\s$/u.test(previous.text)) {
      previous.text += "\n";
    }
    verses.push({
      number: Number(item.number),
      text: renderVerseText(item),
      splitAt: splitOffset(book, chapterNumber, item),
    });
  }
  return verses;
}

/**
 * Returns the 3 John 14 split offset, and undefined for every other verse.
 *
 * @param {Record<string, unknown>} book - helloao book.
 * @param {number} chapterNumber - Chapter number.
 * @param {Record<string, unknown>} item - Verse content item.
 * @returns {number | undefined} The split offset.
 */
function splitOffset(book, chapterNumber, item) {
  if (book.id !== "3JN" || chapterNumber !== 1 || item.number !== 14) {
    return undefined;
  }
  const paragraphs = /** @type {Array<{ offset: number }> | undefined} */ (
    item.paragraphs
  );
  const offset = paragraphs?.[0]?.offset;
  if (offset != null) {
    return offset;
  }
  const text = renderVerseText(item);
  const index = text.search(/\n/);
  if (index < 0) {
    throw new Error("3 John 14 is missing the paragraph split.");
  }
  return index;
}

/**
 * Maps source verses onto our verse numbers.
 *
 * @param {SourceBook[]} sourceBooks - Source books in canon order.
 * @param {Array<[string, number[]]>} bookData - Verse counts from `books.ts`.
 * @returns {AlignedScripture} Stored rows and references the source omits.
 */
function alignWebVerses(sourceBooks, bookData) {
  /** @type {Map<string, { number: number, counts: number[] }>} */
  const booksByName = new Map(
    bookData.map(([name, counts], index) => [
      name,
      { number: index + 1, counts },
    ]),
  );
  /** @type {Map<number, string>} */
  const rows = new Map();

  for (const book of sourceBooks) {
    const meta = booksByName.get(book.name);
    if (!meta) {
      throw new Error(`Unknown book: ${book.name}.`);
    }
    for (const chapter of book.chapters) {
      for (const verse of chapter.verses) {
        for (const piece of splitVerse(verse)) {
          if (!piece.text) {
            continue;
          }
          const target = retarget(book.name, chapter.number, piece.verse);
          if (!isValidVerse(meta.counts, target.chapter, target.verse)) {
            throw new Error(
              `WEB verse does not fit our verse numbers: ${book.name} ${chapter.number}:${verse.number}.`,
            );
          }
          const verseRef = encodeVerseRef(
            meta.number,
            target.chapter,
            target.verse,
          );
          if (rows.has(verseRef)) {
            throw new Error(`Duplicate verse reference: ${verseRef}.`);
          }
          rows.set(verseRef, piece.text);
        }
      }
    }
  }

  /** @type {string[]} */
  const missing = [];
  for (const [name, counts] of bookData) {
    const meta = booksByName.get(name);
    if (!meta) {
      continue;
    }
    counts.forEach((verseCount, chapterIndex) => {
      for (let verse = 1; verse <= verseCount; verse += 1) {
        const verseRef = encodeVerseRef(meta.number, chapterIndex + 1, verse);
        if (!rows.has(verseRef)) {
          missing.push(`${name} ${chapterIndex + 1}:${verse}`);
        }
      }
    });
  }

  return {
    rows: [...rows.entries()]
      .sort((left, right) => left[0] - right[0])
      .map(([verseRef, text]) => ({ verseRef, text })),
    missing,
  };
}

/**
 * Splits a source verse when it holds two of our verse numbers.
 *
 * @param {SourceVerse} verse - The source verse.
 * @returns {Array<{ verse: number, text: string }>} One or two plain verses.
 */
function splitVerse(verse) {
  const text = preserveBreaks(verse.text);
  if (!text.trim()) {
    return [];
  }
  if (verse.splitAt == null) {
    return [{ verse: verse.number, text }];
  }

  const after = verse.text.slice(verse.splitAt);
  const leading = /^\s*/.exec(after)?.[0] ?? "";
  const first = preserveBreaks(verse.text.slice(0, verse.splitAt) + leading);
  const second = preserveBreaks(after.slice(leading.length));
  return [
    { verse: verse.number, text: first },
    { verse: verse.number + 1, text: second },
  ].filter((piece) => piece.text.trim());
}

/**
 * Moves the Romans doxology onto 16:25–27.
 *
 * @param {string} book - Book name.
 * @param {number} chapter - Source chapter.
 * @param {number} verse - Source or split verse number.
 * @returns {{ chapter: number, verse: number }} The verse number we store.
 */
function retarget(book, chapter, verse) {
  return RETARGET.get(`${book} ${chapter}:${verse}`) ?? { chapter, verse };
}

/**
 * Checks a chapter and verse against one book's verse counts.
 *
 * @param {number[]} counts - Verse count of each chapter.
 * @param {number} chapter - Chapter number.
 * @param {number} verse - Verse number.
 * @returns {boolean} True when the verse exists.
 */
function isValidVerse(counts, chapter, verse) {
  const verseCount = counts[chapter - 1];
  return verseCount !== undefined && verse >= 1 && verse <= verseCount;
}

/**
 * Quotes a text value for a SQL string literal.
 *
 * @param {string} value - The verse text.
 * @returns {string} The quoted literal.
 */
function sqlText(value) {
  return `'${value.replaceAll("'", "''")}'`;
}

/**
 * Renders updates that store paragraph and line breaks on the preceding verse.
 *
 * @param {ScriptureRow[]} rows - Verses whose text changed.
 * @returns {string} The migration SQL.
 */
function renderTextUpdates(rows) {
  const batches = [];
  for (let index = 0; index < rows.length; index += 400) {
    const values = rows
      .slice(index, index + 400)
      .map((row) => `  (${row.verseRef}, ${sqlText(row.text)})`);
    batches.push(`update public.scripture_verses as verse
set text = incoming.text
from (values
${values.join(",\n")}
) as incoming(verse_ref, text)
where verse.translation = 'web'
  and verse.verse_ref = incoming.verse_ref;`);
  }
  return `${batches.join("\n\n")}\n`;
}

/**
 * Renders the migration that stores the World English Bible.
 *
 * @param {ScriptureRow[]} rows - Aligned verses.
 * @param {Array<[string, number[]]>} bookData - Verse counts from `books.ts`.
 * @returns {string} The migration SQL.
 */
function renderMigration(rows, bookData) {
  const countRows = bookData.flatMap(([, counts], bookIndex) =>
    counts.map(
      (verseCount, chapterIndex) =>
        `  (${bookIndex + 1}, ${chapterIndex + 1}, ${verseCount})`,
    ),
  );
  const insertBatches = [];
  for (let index = 0; index < rows.length; index += 400) {
    const values = rows
      .slice(index, index + 400)
      .map((row) => `  ('web', ${row.verseRef}, ${sqlText(row.text)})`);
    insertBatches.push(
      `insert into public.scripture_verses (translation, verse_ref, text)\nvalues\n${values.join(",\n")};`,
    );
  }

  return `-- Sessions gain a translation. scripture_verses replaces esv_verses.
-- The World English Bible Classic (public domain, eBible.org) is seeded for
-- every verse number except Luke 17:36, Acts 8:37, Acts 15:34, and Acts 24:7.
-- Romans 14:24-26 is stored as Romans 16:25-27. 3 John 14 is split into
-- 3 John 14 and 15. Decision: docs/decisions/014-web-then-esv.md.
-- Regenerate with: node scripts/web-scripture.cjs <complete.simple.json> <this file>

alter table public.sessions
  add column translation text not null default 'web'
    constraint sessions_translation
    check (translation in ('web', 'esv'));

grant insert (translation) on public.sessions to authenticated;

create table public.scripture_verses (
  translation text not null
    constraint scripture_verses_translation
    check (translation in ('web', 'esv')),
  verse_ref public.verse_ref not null,
  text text not null
    constraint scripture_verses_text_not_blank
    check (btrim(text) <> ''),
  fetched_at timestamptz not null default now(),
  primary key (translation, verse_ref)
);

revoke all on public.scripture_verses from anon, authenticated;
alter table public.scripture_verses enable row level security;

-- The same per-chapter counts as supabase/functions/_shared/bible/books.ts.
-- add_passage uses them to reject a verse number that does not exist.
create table private.chapter_verse_counts (
  book smallint not null,
  chapter smallint not null,
  verse_count smallint not null
    constraint chapter_verse_counts_positive
    check (verse_count > 0),
  primary key (book, chapter)
);

revoke all on private.chapter_verse_counts from anon, authenticated;

insert into private.chapter_verse_counts (book, chapter, verse_count)
values
${countRows.join(",\n")};

create function private.count_verses(start_ref integer, end_ref integer)
returns integer
language plpgsql
immutable
set search_path = ''
as $$
declare
  start_book integer := start_ref / 1000000;
  end_book integer := end_ref / 1000000;
  start_chapter integer := (start_ref / 1000) % 1000;
  end_chapter integer := (end_ref / 1000) % 1000;
  start_verse integer := start_ref % 1000;
  end_verse integer := end_ref % 1000;
  chapter_number integer;
  first_verse integer;
  last_verse integer;
  chapter_count integer;
  total integer := 0;
begin
  if start_book <> end_book or start_ref > end_ref then
    raise exception 'invalid_input'
      using errcode = '22023';
  end if;

  for chapter_number in start_chapter..end_chapter loop
    select counts.verse_count into chapter_count
    from private.chapter_verse_counts as counts
    where counts.book = start_book
      and counts.chapter = chapter_number;

    first_verse := case
      when chapter_number = start_chapter then start_verse
      else 1
    end;
    last_verse := case
      when chapter_number = end_chapter then end_verse
      else chapter_count
    end;

    if chapter_count is null
      or first_verse < 1
      or last_verse is null
      or last_verse > chapter_count
      or first_verse > last_verse then
      raise exception 'invalid_input'
        using errcode = '22023';
    end if;

    total := total + last_verse - first_verse + 1;
  end loop;

  return total;
end;
$$;

revoke execute on function private.count_verses(integer, integer)
  from public, anon, authenticated;

${insertBatches.join("\n\n")}

create or replace function public.session_verses(session_id uuid)
returns table (passage_id uuid, verse_ref integer, text text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.can_read_session(session_verses.session_id) then
    raise exception 'session_not_found'
      using errcode = 'no_data_found';
  end if;

  return query
  select passage.id, verse.verse_ref::integer, verse.text
  from public.passages as passage
  join public.sessions as session
    on session.id = passage.session_id
  join public.scripture_verses as verse
    on verse.translation = session.translation
    and verse.verse_ref between passage.start_ref and passage.end_ref
  where passage.session_id = session_verses.session_id
  order by passage.sort, passage.id, verse.verse_ref;
end;
$$;

drop table public.esv_verses;

-- These verse numbers are valid, and the World English Bible has no text for
-- them. A passage that covers one keeps a footnote instead of a verse row.
create table private.omitted_web_verses (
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
  (44024007, 'Acts 24:7');

-- Leaders attach a passage whose text is already seeded. A missing verse is
-- allowed only when it is one of the omitted verses above. ESV sessions are
-- rejected until the ESV fetch exists.
create function public.add_passage(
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

create function public.session_footnotes(session_id uuid)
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
`;
}

/**
 * Writes the migration when this file is run as a script.
 *
 * @returns {void}
 */
function main() {
  const sourcePath = process.argv[2];
  const outputPath = process.argv[3];
  if (!sourcePath || !outputPath) {
    throw new Error(
      "Usage: node scripts/web-scripture.cjs <complete.simple.json> <migration.sql>",
    );
  }

  const document = JSON.parse(readFileSync(sourcePath, "utf8"));
  const bookData = readBookData();
  const aligned = alignWebVerses(loadHelloAoBooks(document), bookData);
  const missing = [...aligned.missing].sort();
  const expected = [...EXPECTED_MISSING].sort();
  if (missing.join("\n") !== expected.join("\n")) {
    throw new Error(`Unexpected missing verses:\n${missing.join("\n")}`);
  }

  writeFileSync(outputPath, renderMigration(aligned.rows, bookData));
  process.stdout.write(
    `Wrote ${aligned.rows.length} verses to ${outputPath}\n`,
  );
}

module.exports = {
  EXPECTED_MISSING,
  alignWebVerses,
  encodeVerseRef,
  loadHelloAoBooks,
  plainVerseText,
  readBookData,
  renderMigration,
  renderTextUpdates,
};

if (require.main === module) {
  main();
}
