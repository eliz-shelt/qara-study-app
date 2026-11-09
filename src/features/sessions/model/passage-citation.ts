import { BIBLE_BOOKS, encodeVerseRef } from "../../../lib/bible";
import type { BibleBook } from "../../../lib/bible";

/**
 * Messages for a passage citation. The author form shows these and does not
 * show parser internals.
 */
export const PASSAGE_CITATION_MESSAGES = {
  required: "Enter a passage, such as John 1:1–5 or Psalm 23.",
  shape:
    "Enter a passage in one book, such as John 1:1–5, John 1:50–2:2, or Psalm 23.",
  verseDoesNotExist: "That verse does not exist.",
  chapterDoesNotExist: "That chapter does not exist.",
  reversed: "The passage must start at or before where it ends.",
} as const;

/**
 * A contiguous passage in one book, as verse references.
 */
export type PassageRange = {
  /** First verse, encoded as `BBCCCVVV`. */
  readonly startRef: number;
  /** Last verse, encoded as `BBCCCVVV`. */
  readonly endRef: number;
};

/**
 * A citation the author form can save, or the message that explains why not.
 */
export type PassageCitationResult =
  | { readonly ok: true; readonly value: PassageRange }
  | { readonly ok: false; readonly message: string };

const BOOKS_BY_NAME = new Map(
  BIBLE_BOOKS.map((book) => [normalizeBookName(book.name), book]),
);

/**
 * Names leaders type that are not the canonical book name.
 */
const BOOK_ALIASES = new Map<string, string>([
  ["psalm", "psalms"],
  ["song of songs", "song of solomon"],
]);

/**
 * Hyphen, en dash, or em dash between the start and end of a range.
 */
const RANGE_DASH = "[-\u2013\u2014]";

const CITATION_PATTERN = new RegExp(
  `^(.+?)\\s+(\\d+)(?::(\\d+)(?:\\s*${RANGE_DASH}\\s*(?:(\\d+):)?(\\d+))?)?$`,
);

/**
 * Parses a citation such as `John 1:1–5`, `John 1:50–2:2`, or `Psalm 23`.
 * A chapter with no verse means that whole chapter. Book names match the
 * Protestant canon, ignoring case and extra spaces. `Psalm` means Psalms.
 *
 * @param input - The citation typed on the author form.
 * @returns The encoded range, or a message the form can show.
 */
export function parsePassageCitation(input: string): PassageCitationResult {
  const citation = normalizeBookName(input);
  if (citation.length === 0) {
    return { ok: false, message: PASSAGE_CITATION_MESSAGES.required };
  }

  const match = CITATION_PATTERN.exec(citation);
  const book = match ? findBook(match[1] ?? "") : undefined;
  if (!match || !book) {
    return { ok: false, message: PASSAGE_CITATION_MESSAGES.shape };
  }

  return rangeForBook(book, match);
}

/**
 * Resolves a typed book name, including the aliases leaders use.
 *
 * @param name - Lowercase book name from the citation.
 * @returns The canon book, or undefined when the name is unknown.
 */
function findBook(name: string): BibleBook | undefined {
  return BOOKS_BY_NAME.get(BOOK_ALIASES.get(name) ?? name);
}

/**
 * Collapses whitespace and lowercases a book name for lookup.
 *
 * @param value - Raw book or citation text.
 * @returns A single-spaced lowercase name.
 */
function normalizeBookName(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Encodes the start and end captured from a citation in one book.
 *
 * @param book - The book named in the citation.
 * @param match - Groups from {@link CITATION_PATTERN}.
 * @returns The encoded range, or a message when a verse is missing or reversed.
 */
function rangeForBook(
  book: BibleBook,
  match: RegExpExecArray,
): PassageCitationResult {
  const startChapter = Number(match[2]);
  if (match[3] === undefined) {
    return wholeChapter(book, startChapter);
  }

  const startVerse = Number(match[3]);
  const endChapter = match[4] === undefined ? startChapter : Number(match[4]);
  const endVerse = match[5] === undefined ? startVerse : Number(match[5]);

  let startRef: number;
  let endRef: number;
  try {
    startRef = encodeVerseRef({
      book: book.number,
      chapter: startChapter,
      verse: startVerse,
    });
    endRef = encodeVerseRef({
      book: book.number,
      chapter: endChapter,
      verse: endVerse,
    });
  } catch (error) {
    if (error instanceof RangeError) {
      return {
        ok: false,
        message: PASSAGE_CITATION_MESSAGES.verseDoesNotExist,
      };
    }
    throw error;
  }

  if (startRef > endRef) {
    return { ok: false, message: PASSAGE_CITATION_MESSAGES.reversed };
  }

  return { ok: true, value: { startRef, endRef } };
}

/**
 * Encodes every verse of one chapter.
 *
 * @param book - The book named in the citation.
 * @param chapter - The chapter number.
 * @returns That chapter, or a message when the chapter is not in the book.
 */
function wholeChapter(book: BibleBook, chapter: number): PassageCitationResult {
  const lastVerse = book.verseCounts[chapter - 1];
  if (lastVerse === undefined) {
    return {
      ok: false,
      message: PASSAGE_CITATION_MESSAGES.chapterDoesNotExist,
    };
  }

  return {
    ok: true,
    value: {
      startRef: encodeVerseRef({
        book: book.number,
        chapter,
        verse: 1,
      }),
      endRef: encodeVerseRef({
        book: book.number,
        chapter,
        verse: lastVerse,
      }),
    },
  };
}
