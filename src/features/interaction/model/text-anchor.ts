/**
 * One verse of displayed text. `ref` is the `BBCCCVVV` verse identity (decision 006).
 */
export type VerseText = {
  readonly ref: number;
  readonly text: string;
};

/**
 * A tappable word: a run of non-whitespace characters in one verse.
 * `start` is inclusive and `end` is exclusive, both offsets into the verse's plain text.
 */
export type WordToken = {
  readonly ref: number;
  readonly start: number;
  readonly end: number;
  readonly text: string;
};

/**
 * A selected span, stored as character offsets into each verse's plain text.
 * `endOffset` is exclusive.
 */
export type TextAnchor = {
  readonly startRef: number;
  readonly startOffset: number;
  readonly endRef: number;
  readonly endOffset: number;
};

/**
 * Text placed between verses when they are joined into one string.
 */
export const VERSE_SEPARATOR = "\n";

const WORD_PATTERN = /\S+/g;

/**
 * Splits a verse into word tokens with their character offsets.
 */
export function tokenizeVerse({ ref, text }: VerseText): readonly WordToken[] {
  return Array.from(text.matchAll(WORD_PATTERN), (match) => ({
    ref,
    start: match.index,
    end: match.index + match[0].length,
    text: match[0],
  }));
}

/**
 * The span from one tapped word to another, in reading order.
 * Tapping the same word twice selects that word.
 */
export function anchorFromTokens(
  first: WordToken,
  second: WordToken,
): TextAnchor {
  const [start, end] =
    compareTokens(first, second) <= 0 ? [first, second] : [second, first];
  return {
    startRef: start.ref,
    startOffset: start.start,
    endRef: end.ref,
    endOffset: end.end,
  };
}

/**
 * Words tapped so far. `end` is null until the second tap.
 */
export type TapSelection = {
  readonly start: WordToken;
  readonly end: WordToken | null;
};

/**
 * The selection after a tap: the first tap sets the start, the second sets the
 * end, and a tap after a finished span starts a new one.
 */
export function selectTappedWord(
  selection: TapSelection | null,
  token: WordToken,
): TapSelection {
  if (selection === null || selection.end !== null) {
    return { start: token, end: null };
  }
  return { start: selection.start, end: token };
}

/**
 * The span a tap selection covers. Before the second tap it is the start word.
 */
export function anchorFromTapSelection({
  start,
  end,
}: TapSelection): TextAnchor {
  return anchorFromTokens(start, end ?? start);
}

/**
 * True when the whole token lies inside the anchor.
 */
export function isTokenInAnchor(token: WordToken, anchor: TextAnchor): boolean {
  const startsAfterAnchorStart =
    token.ref > anchor.startRef ||
    (token.ref === anchor.startRef && token.start >= anchor.startOffset);
  const endsBeforeAnchorEnd =
    token.ref < anchor.endRef ||
    (token.ref === anchor.endRef && token.end <= anchor.endOffset);
  return startsAfterAnchorStart && endsBeforeAnchorEnd;
}

/**
 * The text an anchor points at, with verses joined by {@link VERSE_SEPARATOR}.
 *
 * @throws RangeError when an anchor ref is not among the verses.
 */
export function anchorText(
  verses: readonly VerseText[],
  anchor: TextAnchor,
): string {
  const startIndex = verses.findIndex((verse) => verse.ref === anchor.startRef);
  const endIndex = verses.findIndex((verse) => verse.ref === anchor.endRef);
  if (startIndex === -1 || endIndex === -1) {
    throw new RangeError("Anchor refers to a verse that is not displayed.");
  }
  return verses
    .slice(startIndex, endIndex + 1)
    .map((verse, index, covered) => {
      const from = index === 0 ? anchor.startOffset : 0;
      const to = index === covered.length - 1 ? anchor.endOffset : undefined;
      return verse.text.slice(from, to);
    })
    .join(VERSE_SEPARATOR);
}

/**
 * Joins verses with {@link VERSE_SEPARATOR}, for a single selectable text field.
 */
export function joinVerses(verses: readonly VerseText[]): string {
  return verses.map((verse) => verse.text).join(VERSE_SEPARATOR);
}

/**
 * Converts a selection range in {@link joinVerses} output to an anchor.
 * Returns null for a collapsed selection (a caret with nothing selected).
 * A start on a separator moves to the next verse; an end on a separator stays
 * at the end of the previous verse.
 *
 * @throws RangeError when an offset falls outside the joined text.
 */
export function anchorFromJoinedRange(
  verses: readonly VerseText[],
  selectionStart: number,
  selectionEnd: number,
): TextAnchor | null {
  const joinedLength = joinVerses(verses).length;
  const [from, to] = [
    Math.min(selectionStart, selectionEnd),
    Math.max(selectionStart, selectionEnd),
  ];
  if (from < 0 || to > joinedLength) {
    throw new RangeError(
      `Selection ${from}–${to} is outside text of length ${joinedLength}.`,
    );
  }
  if (from === to) {
    return null;
  }
  const start = locateJoinedOffset(verses, from, "start");
  const end = locateJoinedOffset(verses, to, "end");
  return {
    startRef: start.ref,
    startOffset: start.offset,
    endRef: end.ref,
    endOffset: end.offset,
  };
}

/**
 * Finds the verse and verse-local offset for an offset into the joined text.
 * `side` decides which verse owns the boundary between two verses.
 */
function locateJoinedOffset(
  verses: readonly VerseText[],
  joinedOffset: number,
  side: "start" | "end",
): { readonly ref: number; readonly offset: number } {
  let verseStart = 0;
  for (const [index, verse] of verses.entries()) {
    const verseEnd = verseStart + verse.text.length;
    const isLastVerse = index === verses.length - 1;
    const ownsBoundary = side === "end" || isLastVerse;
    if (
      joinedOffset < verseEnd ||
      (joinedOffset === verseEnd && ownsBoundary)
    ) {
      // A start on the separator lands just before this verse.
      return { ref: verse.ref, offset: Math.max(0, joinedOffset - verseStart) };
    }
    verseStart = verseEnd + VERSE_SEPARATOR.length;
  }
  throw new RangeError(`Offset ${joinedOffset} is outside the verses.`);
}

/**
 * Orders tokens by verse, then by position in the verse.
 */
function compareTokens(a: WordToken, b: WordToken): number {
  return a.ref === b.ref ? a.start - b.start : a.ref - b.ref;
}
