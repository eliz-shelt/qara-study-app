import { BIBLE_BOOKS } from "./books.ts";

/** The parts of a verse reference. */
export type VerseRefParts = {
  readonly book: number;
  readonly chapter: number;
  readonly verse: number;
};

const BOOK_FACTOR = 1_000_000;
const CHAPTER_FACTOR = 1_000;

/** Returns the verse count of a chapter, or `undefined` when the book or chapter does not exist. */
function getChapterVerseCount(
  book: number,
  chapter: number,
): number | undefined {
  return BIBLE_BOOKS[book - 1]?.verseCounts[chapter - 1];
}

/**
 * Encodes a verse as the integer `BBCCCVVV`. John 1:1 is `43001001`.
 * Integer order inside a book is canonical reading order.
 *
 * @param parts - The book, chapter, and verse numbers.
 * @returns The encoded verse reference.
 * @throws {RangeError} When the verse does not exist.
 */
export function encodeVerseRef({
  book,
  chapter,
  verse,
}: VerseRefParts): number {
  const ref = book * BOOK_FACTOR + chapter * CHAPTER_FACTOR + verse;
  if (!isValidVerseRef(ref)) {
    throw new RangeError(
      `Verse does not exist: book ${book}, chapter ${chapter}, verse ${verse}.`,
    );
  }
  return ref;
}

/**
 * Splits a verse reference into book, chapter, and verse without validating it.
 *
 * @param ref - An encoded verse reference.
 * @returns The book, chapter, and verse numbers.
 */
export function decodeVerseRef(ref: number): VerseRefParts {
  return {
    book: Math.floor(ref / BOOK_FACTOR),
    chapter: Math.floor((ref % BOOK_FACTOR) / CHAPTER_FACTOR),
    verse: ref % CHAPTER_FACTOR,
  };
}

/**
 * Checks that a value is an encoded reference to a verse that exists.
 *
 * @param ref - The value to check.
 * @returns `true` when the book, chapter, and verse exist.
 */
export function isValidVerseRef(ref: number): boolean {
  if (!Number.isInteger(ref)) {
    return false;
  }
  const { book, chapter, verse } = decodeVerseRef(ref);
  const chapterVerseCount = getChapterVerseCount(book, chapter);
  return (
    chapterVerseCount !== undefined && verse >= 1 && verse <= chapterVerseCount
  );
}

/**
 * Returns the number of verses in a book.
 *
 * @param book - The book number, 1 through 66.
 * @returns The total verse count of the book.
 * @throws {RangeError} When the book does not exist.
 */
export function getBookVerseCount(book: number): number {
  const entry = BIBLE_BOOKS[book - 1];
  if (!entry) {
    throw new RangeError(`Book does not exist: ${book}.`);
  }
  return entry.verseCounts.reduce((total, count) => total + count, 0);
}

/**
 * Counts the verses from `startRef` to `endRef` inclusive. The range may cross chapters.
 *
 * @param startRef - The first verse of the range.
 * @param endRef - The last verse of the range.
 * @returns The number of verses in the range.
 * @throws {RangeError} When a reference is invalid, the refs are in different books, or the range is reversed.
 */
export function countVersesInRange(startRef: number, endRef: number): number {
  if (!isValidVerseRef(startRef) || !isValidVerseRef(endRef)) {
    throw new RangeError("Range contains a verse that does not exist.");
  }
  const start = decodeVerseRef(startRef);
  const end = decodeVerseRef(endRef);
  if (start.book !== end.book) {
    throw new RangeError("A range must stay within one book.");
  }
  if (startRef > endRef) {
    throw new RangeError("Range start must not come after range end.");
  }
  const { verseCounts } = BIBLE_BOOKS[start.book - 1];
  let count = 0;
  for (let chapter = start.chapter; chapter <= end.chapter; chapter += 1) {
    const first = chapter === start.chapter ? start.verse : 1;
    const last = chapter === end.chapter ? end.verse : verseCounts[chapter - 1];
    count += last - first + 1;
  }
  return count;
}
