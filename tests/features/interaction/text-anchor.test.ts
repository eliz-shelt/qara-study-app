import {
  anchorFromJoinedRange,
  anchorFromTokens,
  anchorFromTapSelection,
  anchorText,
  isTokenInAnchor,
  joinVerses,
  selectTappedWord,
  tokenizeVerse,
} from "../../../src/features/interaction/model/text-anchor";
import type { VerseText } from "../../../src/features/interaction/model/text-anchor";

const JOHN_1_1: VerseText = { ref: 43001001, text: "In the beginning was" };
const JOHN_1_2: VerseText = { ref: 43001002, text: "The same was" };
const VERSES = [JOHN_1_1, JOHN_1_2];

describe("tokenizeVerse", () => {
  it("splits on whitespace and keeps each word's offsets", () => {
    expect(tokenizeVerse({ ref: 1, text: "In  the Word," })).toEqual([
      { ref: 1, start: 0, end: 2, text: "In" },
      { ref: 1, start: 4, end: 7, text: "the" },
      { ref: 1, start: 8, end: 13, text: "Word," },
    ]);
  });

  it("returns no tokens for blank text", () => {
    expect(tokenizeVerse({ ref: 1, text: "   " })).toEqual([]);
  });
});

describe("anchorFromTokens", () => {
  const [inWord, , beginning] = tokenizeVerse(JOHN_1_1);
  const [, same] = tokenizeVerse(JOHN_1_2);

  it("spans from the start of the first word to the end of the second", () => {
    expect(anchorFromTokens(inWord, beginning)).toEqual({
      startRef: 43001001,
      startOffset: 0,
      endRef: 43001001,
      endOffset: 16,
    });
  });

  it("orders words tapped in reverse, across verses", () => {
    expect(anchorFromTokens(same, beginning)).toEqual({
      startRef: 43001001,
      startOffset: 7,
      endRef: 43001002,
      endOffset: 8,
    });
  });

  it("selects one word when it is tapped twice", () => {
    expect(anchorFromTokens(beginning, beginning)).toEqual({
      startRef: 43001001,
      startOffset: 7,
      endRef: 43001001,
      endOffset: 16,
    });
  });
});

describe("selectTappedWord", () => {
  const [inWord, the, beginning] = tokenizeVerse(JOHN_1_1);

  it("sets the start on the first tap and the end on the second", () => {
    const first = selectTappedWord(null, inWord);
    expect(first).toEqual({ start: inWord, end: null });
    expect(selectTappedWord(first, beginning)).toEqual({
      start: inWord,
      end: beginning,
    });
  });

  it("starts a new span after a finished one", () => {
    expect(selectTappedWord({ start: inWord, end: beginning }, the)).toEqual({
      start: the,
      end: null,
    });
  });
});

describe("anchorFromTapSelection", () => {
  const [inWord, , beginning] = tokenizeVerse(JOHN_1_1);

  it("covers only the start word before the second tap", () => {
    expect(anchorFromTapSelection({ start: beginning, end: null })).toEqual(
      anchorFromTokens(beginning, beginning),
    );
  });

  it("covers the full span after the second tap", () => {
    expect(anchorFromTapSelection({ start: beginning, end: inWord })).toEqual(
      anchorFromTokens(inWord, beginning),
    );
  });
});

describe("isTokenInAnchor", () => {
  const tokens = VERSES.flatMap(tokenizeVerse);
  const anchor = anchorFromTokens(tokens[2], tokens[5]);

  it("includes the tapped words and the words between them", () => {
    expect(
      tokens
        .filter((token) => isTokenInAnchor(token, anchor))
        .map((t) => t.text),
    ).toEqual(["beginning", "was", "The", "same"]);
  });
});

describe("anchorText", () => {
  it("returns the phrase inside one verse", () => {
    expect(
      anchorText(VERSES, {
        startRef: 43001001,
        startOffset: 7,
        endRef: 43001001,
        endOffset: 16,
      }),
    ).toBe("beginning");
  });

  it("joins a phrase across verses", () => {
    expect(
      anchorText(VERSES, {
        startRef: 43001001,
        startOffset: 17,
        endRef: 43001002,
        endOffset: 3,
      }),
    ).toBe("was\nThe");
  });

  it("throws when a ref is not displayed", () => {
    expect(() =>
      anchorText(VERSES, {
        startRef: 43001009,
        startOffset: 0,
        endRef: 43001009,
        endOffset: 1,
      }),
    ).toThrow(RangeError);
  });
});

describe("anchorFromJoinedRange", () => {
  // Joined text: "In the beginning was\nThe same was"; the separator is at 20.
  it("maps a range inside one verse", () => {
    expect(anchorFromJoinedRange(VERSES, 3, 6)).toEqual({
      startRef: 43001001,
      startOffset: 3,
      endRef: 43001001,
      endOffset: 6,
    });
  });

  it("maps a range across the verse separator", () => {
    expect(anchorFromJoinedRange(VERSES, 7, 29)).toEqual({
      startRef: 43001001,
      startOffset: 7,
      endRef: 43001002,
      endOffset: 8,
    });
  });

  it("accepts a backward selection", () => {
    expect(anchorFromJoinedRange(VERSES, 6, 3)).toEqual(
      anchorFromJoinedRange(VERSES, 3, 6),
    );
  });

  it("moves a start on the separator to the next verse", () => {
    expect(anchorFromJoinedRange(VERSES, 20, 24)).toEqual({
      startRef: 43001002,
      startOffset: 0,
      endRef: 43001002,
      endOffset: 3,
    });
  });

  it("keeps an end on the separator in the previous verse", () => {
    expect(anchorFromJoinedRange(VERSES, 17, 20)).toEqual({
      startRef: 43001001,
      startOffset: 17,
      endRef: 43001001,
      endOffset: 20,
    });
  });

  it("covers the whole joined text", () => {
    expect(anchorFromJoinedRange(VERSES, 0, joinVerses(VERSES).length)).toEqual(
      {
        startRef: 43001001,
        startOffset: 0,
        endRef: 43001002,
        endOffset: 12,
      },
    );
  });

  it("returns null for a collapsed selection", () => {
    expect(anchorFromJoinedRange(VERSES, 5, 5)).toBeNull();
  });

  it("throws for offsets outside the text", () => {
    expect(() => anchorFromJoinedRange(VERSES, -1, 3)).toThrow(RangeError);
    expect(() => anchorFromJoinedRange(VERSES, 0, 34)).toThrow(RangeError);
  });
});
