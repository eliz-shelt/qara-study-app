import {
  BIBLE_BOOKS,
  countVersesInRange,
  decodeVerseRef,
  encodeVerseRef,
  getBookVerseCount,
  isValidVerseRef,
} from "../../src/lib/bible";

describe("versification data", () => {
  it("lists 66 books in canon order", () => {
    expect(BIBLE_BOOKS).toHaveLength(66);
    expect(BIBLE_BOOKS[0]).toMatchObject({ number: 1, name: "Genesis" });
    expect(BIBLE_BOOKS[65]).toMatchObject({ number: 66, name: "Revelation" });
  });

  it("matches known chapter counts", () => {
    expect(BIBLE_BOOKS[18].verseCounts).toHaveLength(1 + 149);
    expect(BIBLE_BOOKS[38].verseCounts).toHaveLength(4);
    expect(BIBLE_BOOKS[0].verseCounts).toHaveLength(50);
    expect(BIBLE_BOOKS[65].verseCounts).toHaveLength(22);
  });

  it("matches known verse totals", () => {
    expect(getBookVerseCount(1)).toBe(1533);
    expect(getBookVerseCount(19)).toBe(2461);
    expect(getBookVerseCount(43)).toBe(879);
    expect(getBookVerseCount(66)).toBe(404);
  });

  it("uses English chapter and verse numbering", () => {
    expect(BIBLE_BOOKS[38].verseCounts[3]).toBe(6);
    expect(BIBLE_BOOKS[63].verseCounts[0]).toBe(15);
    expect(BIBLE_BOOKS[44].verseCounts[15]).toBe(27);
  });
});

describe("verse refs", () => {
  it("encodes John 1:1 as 43001001", () => {
    expect(encodeVerseRef({ book: 43, chapter: 1, verse: 1 })).toBe(43001001);
  });

  it("round-trips the first and last verse of every chapter", () => {
    for (const { number, verseCounts } of BIBLE_BOOKS) {
      verseCounts.forEach((count, index) => {
        for (const verse of [1, count]) {
          const parts = { book: number, chapter: index + 1, verse };
          expect(decodeVerseRef(encodeVerseRef(parts))).toEqual(parts);
        }
      });
    }
  });

  it("rejects chapter 0, verse 0, and a verse past the chapter end", () => {
    expect(isValidVerseRef(43000001)).toBe(false);
    expect(isValidVerseRef(43001000)).toBe(false);
    expect(isValidVerseRef(43001052)).toBe(false);
    expect(() => encodeVerseRef({ book: 43, chapter: 1, verse: 52 })).toThrow(
      RangeError,
    );
  });

  it("rejects unknown books, chapters, and non-integers", () => {
    expect(isValidVerseRef(67001001)).toBe(false);
    expect(isValidVerseRef(43022001)).toBe(false);
    expect(isValidVerseRef(1.5)).toBe(false);
  });
});

describe("countVersesInRange", () => {
  it("counts within a chapter", () => {
    expect(countVersesInRange(43001001, 43001005)).toBe(5);
    expect(countVersesInRange(43001001, 43001001)).toBe(1);
  });

  it("counts across chapters (John 1:50-2:2 is 4)", () => {
    expect(countVersesInRange(43001050, 43002002)).toBe(4);
  });

  it("counts across several chapters", () => {
    expect(countVersesInRange(43001001, 43003036)).toBe(51 + 25 + 36);
  });

  it("rejects a cross-book range", () => {
    expect(() => countVersesInRange(43021025, 44001001)).toThrow(RangeError);
  });

  it("rejects a reversed range and an invalid verse", () => {
    expect(() => countVersesInRange(43001005, 43001001)).toThrow(RangeError);
    expect(() => countVersesInRange(43001001, 43001052)).toThrow(RangeError);
  });
});
