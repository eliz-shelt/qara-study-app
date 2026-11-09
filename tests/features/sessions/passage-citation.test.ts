import { BIBLE_BOOKS, encodeVerseRef } from "../../../src/lib/bible";
import {
  PASSAGE_CITATION_MESSAGES,
  parsePassageCitation,
} from "../../../src/features/sessions/model/passage-citation";

/**
 * Encodes a verse from a book name.
 */
function verse(name: string, chapter: number, verseNumber: number): number {
  const book = BIBLE_BOOKS.find((entry) => entry.name === name);
  if (!book) {
    throw new Error(`Missing book ${name}`);
  }
  return encodeVerseRef({
    book: book.number,
    chapter,
    verse: verseNumber,
  });
}

/**
 * Verse count of one chapter.
 */
function chapterVerseCount(name: string, chapter: number): number {
  const book = BIBLE_BOOKS.find((entry) => entry.name === name);
  const count = book?.verseCounts[chapter - 1];
  if (count === undefined) {
    throw new Error(`Missing ${name} ${chapter}`);
  }
  return count;
}

describe("parsePassageCitation", () => {
  it("parses a same-chapter range", () => {
    expect(parsePassageCitation("John 1:1-5")).toEqual({
      ok: true,
      value: {
        startRef: verse("John", 1, 1),
        endRef: verse("John", 1, 5),
      },
    });
  });

  it("accepts an en dash, an em dash, and extra spaces", () => {
    const expected = {
      ok: true,
      value: {
        startRef: verse("John", 1, 1),
        endRef: verse("John", 1, 5),
      },
    };
    expect(parsePassageCitation("  john   1:1 – 5  ")).toEqual(expected);
    expect(parsePassageCitation("John 1:1—5")).toEqual(expected);
  });

  it("parses a single verse", () => {
    expect(parsePassageCitation("John 1:1")).toEqual({
      ok: true,
      value: {
        startRef: verse("John", 1, 1),
        endRef: verse("John", 1, 1),
      },
    });
  });

  it("parses a range that crosses chapters", () => {
    expect(parsePassageCitation("John 1:50-2:2")).toEqual({
      ok: true,
      value: {
        startRef: verse("John", 1, 50),
        endRef: verse("John", 2, 2),
      },
    });
  });

  it("parses a numbered book", () => {
    expect(parsePassageCitation("3 John 1:14-15")).toEqual({
      ok: true,
      value: {
        startRef: verse("3 John", 1, 14),
        endRef: verse("3 John", 1, 15),
      },
    });
  });

  it("accepts a verse the World English Bible omits", () => {
    expect(parsePassageCitation("Luke 17:35-37")).toEqual({
      ok: true,
      value: {
        startRef: verse("Luke", 17, 35),
        endRef: verse("Luke", 17, 37),
      },
    });
  });

  it("parses a whole chapter, including the name Psalm", () => {
    const ecclesiastes = chapterVerseCount("Ecclesiastes", 3);
    const psalm = chapterVerseCount("Psalms", 23);
    expect(parsePassageCitation("Ecclesiastes 3")).toEqual({
      ok: true,
      value: {
        startRef: verse("Ecclesiastes", 3, 1),
        endRef: verse("Ecclesiastes", 3, ecclesiastes),
      },
    });
    expect(parsePassageCitation("Psalm 23")).toEqual({
      ok: true,
      value: {
        startRef: verse("Psalms", 23, 1),
        endRef: verse("Psalms", 23, psalm),
      },
    });
  });

  it("parses the verse ranges used on the author form", () => {
    expect(parsePassageCitation("Proverbs 11:4-7").ok).toBe(true);
    expect(parsePassageCitation("Romans 8:38-39")).toEqual({
      ok: true,
      value: {
        startRef: verse("Romans", 8, 38),
        endRef: verse("Romans", 8, 39),
      },
    });
  });

  it("rejects a chapter the book does not have", () => {
    expect(parsePassageCitation("Psalm 200")).toEqual({
      ok: false,
      message: PASSAGE_CITATION_MESSAGES.chapterDoesNotExist,
    });
  });

  it("rejects a blank citation", () => {
    expect(parsePassageCitation("   ")).toEqual({
      ok: false,
      message: PASSAGE_CITATION_MESSAGES.required,
    });
  });

  it("rejects an unknown book and a cross-book citation", () => {
    expect(parsePassageCitation("Judea 1:1")).toEqual({
      ok: false,
      message: PASSAGE_CITATION_MESSAGES.shape,
    });
    expect(parsePassageCitation("John 1:1-Acts 1:1")).toEqual({
      ok: false,
      message: PASSAGE_CITATION_MESSAGES.shape,
    });
  });

  it("rejects a verse that does not exist", () => {
    expect(parsePassageCitation("John 1:52")).toEqual({
      ok: false,
      message: PASSAGE_CITATION_MESSAGES.verseDoesNotExist,
    });
  });

  it("rejects a reversed range", () => {
    expect(parsePassageCitation("John 1:5-1")).toEqual({
      ok: false,
      message: PASSAGE_CITATION_MESSAGES.reversed,
    });
  });
});
