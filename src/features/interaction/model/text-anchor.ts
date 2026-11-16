/**
 * One verse of displayed text. `ref` is the `BBCCCVVV` verse identity (decision 006).
 */
export type VerseText = {
  /** Encoded verse reference. */
  readonly ref: number;
  /** Plain verse text. Offsets index this string. */
  readonly text: string;
};

/**
 * A tappable word: a run of non-whitespace characters in one verse.
 * `start` is inclusive and `end` is exclusive, both offsets into the verse's plain text.
 */
export type WordToken = {
  /** Encoded verse reference. */
  readonly ref: number;
  /** Inclusive offset of the word in the verse text. */
  readonly start: number;
  /** Exclusive offset of the word in the verse text. */
  readonly end: number;
  /** The word, including any punctuation attached to it. */
  readonly text: string;
};

/**
 * A selected span, stored as character offsets into each verse's plain text.
 * `endOffset` is exclusive.
 */
export type TextAnchor = {
  /** Verse where the span starts. */
  readonly startRef: number;
  /** Inclusive offset in the start verse. */
  readonly startOffset: number;
  /** Verse where the span ends. */
  readonly endRef: number;
  /** Exclusive offset in the end verse. */
  readonly endOffset: number;
};

/**
 * Words tapped so far. `end` is null until the second tap.
 */
export type TapSelection = {
  /** The first word of the gesture. */
  readonly start: WordToken;
  /** The second word, or null after only one tap. */
  readonly end: WordToken | null;
};

/**
 * Text placed between verses when a span crosses a verse boundary.
 */
export const VERSE_SEPARATOR = "\n";

const WORD_PATTERN = /\S+/g;

/**
 * Splits a verse into word tokens with their character offsets.
 *
 * @param verse - The verse to split.
 * @param verse.ref - Encoded verse reference.
 * @param verse.text - Plain verse text.
 * @returns The words in reading order. Blank text returns none.
 */
export function tokenizeVerse({ ref, text }: VerseText): readonly WordToken[] {
  return Array.from(text.matchAll(WORD_PATTERN), (match) => {
    const start = match.index ?? 0;
    return {
      ref,
      start,
      end: start + match[0].length,
      text: match[0],
    };
  });
}

/**
 * The span from one tapped word to another, in reading order.
 * Tapping the same word twice selects that word.
 *
 * @param first - One tapped word.
 * @param second - The other tapped word.
 * @returns The anchor covering both words.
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
 * The selection after a tap. The first tap selects that word. Tapping it
 * again clears the selection. A tap on a different word sets the end, and a
 * tap after a finished span starts a new one.
 *
 * @param selection - The span so far, or null before the first tap.
 * @param token - The word that was tapped.
 * @returns The selection after that tap, or null when the tap clears it.
 */
export function selectTappedWord(
  selection: TapSelection | null,
  token: WordToken,
): TapSelection | null {
  if (selection !== null && isOnlySelectedWord(selection, token)) {
    return null;
  }
  if (selection === null || selection.end !== null) {
    return { start: token, end: null };
  }
  return { start: selection.start, end: token };
}

/**
 * The span a tap selection covers. Before the second tap it is the start word.
 *
 * @param selection - The words tapped so far.
 * @param selection.start - The first word.
 * @param selection.end - The second word, or null.
 * @returns The anchor for the current selection.
 */
export function anchorFromTapSelection({
  start,
  end,
}: TapSelection): TextAnchor {
  return anchorFromTokens(start, end ?? start);
}

/**
 * The anchor that covers one verse from the first character through the last.
 *
 * @param verse - The verse the response is opened on.
 * @param verse.ref - Encoded verse reference.
 * @param verse.text - Plain verse text.
 * @returns A span of that whole verse.
 */
export function wholeVerseAnchor({ ref, text }: VerseText): TextAnchor {
  return {
    startRef: ref,
    startOffset: 0,
    endRef: ref,
    endOffset: text.length,
  };
}

/**
 * True when the whole token lies inside the anchor.
 *
 * @param token - A word in the reader.
 * @param anchor - The span to test.
 * @returns Whether the word is wholly inside the span.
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
 * @param verses - Verses in canonical order.
 * @param anchor - The span to read.
 * @returns The plain text inside the span.
 * @throws {RangeError} When an anchor ref is not among the verses.
 */
export function anchorText(
  verses: readonly VerseText[],
  anchor: TextAnchor,
): string {
  const startIndex = verses.findIndex((verse) => verse.ref === anchor.startRef);
  const endIndex = verses.findIndex((verse) => verse.ref === anchor.endRef);
  if (startIndex === -1 || endIndex === -1 || startIndex > endIndex) {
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
 * True when `token` is the only word in the selection.
 * A second tap on that word clears it.
 *
 * @param selection - The span so far.
 * @param token - The word that was tapped.
 * @returns Whether the tap should clear the selection.
 */
function isOnlySelectedWord(
  selection: TapSelection,
  token: WordToken,
): boolean {
  if (!isSameWord(selection.start, token)) {
    return false;
  }
  return selection.end === null || isSameWord(selection.end, token);
}

/**
 * True when two tokens are the same word in the same verse.
 *
 * @param left - One word.
 * @param right - Another word.
 * @returns Whether they share a verse and the same offsets.
 */
function isSameWord(left: WordToken, right: WordToken): boolean {
  return (
    left.ref === right.ref &&
    left.start === right.start &&
    left.end === right.end
  );
}

/**
 * Orders tokens by verse, then by position in the verse.
 *
 * @param left - One word.
 * @param right - Another word.
 * @returns A negative number when `left` comes first.
 */
function compareTokens(left: WordToken, right: WordToken): number {
  return left.ref === right.ref
    ? left.start - right.start
    : left.ref - right.ref;
}
