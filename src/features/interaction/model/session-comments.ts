import { decodeVerseRef } from "../../../lib/bible";
import { anchorFromTapSelection, isTokenInAnchor } from "./text-anchor";
import type { TapSelection, TextAnchor, WordToken } from "./text-anchor";

/**
 * The longest comment the database accepts, after trimming.
 */
export const MAX_COMMENT_BODY_LENGTH = 4000;

/**
 * Messages the reader shows for comments.
 */
export const COMMENT_MESSAGES = {
  couldNotLoad: "Could not load the discussion. Try again.",
  couldNotPost: "Could not post that comment. Try again.",
  empty: "Write a comment before posting.",
  tooLong: "That comment is too long.",
  sameBook: "Choose words in the same book.",
  formerMember: "Former member.",
  deleted: "This comment has been deleted",
  unanchored: "Unanchored",
  selectHint:
    "Tap a start word, then an end word. Tap a selected word again to clear it.",
  loading: "Loading discussion…",
} as const;

/**
 * A passage range that can keep a comment on its span.
 * Bounds match `private.session_covers`: both ends are inclusive.
 */
export type PassageSpan = {
  /** First verse the passage covers. */
  readonly startRef: number;
  /** Last verse the passage covers. */
  readonly endRef: number;
};

/**
 * A comment row plus the author's display name, before placement.
 */
export type SessionComment = {
  /** Post id. */
  readonly id: string;
  /** Comment text. Empty when the post is voice only. */
  readonly body: string;
  /** Voice object path, or null when the post is text only. */
  readonly audioPath: string | null;
  /** Author, or null after the account is deleted or the comment is removed. */
  readonly authorId: string | null;
  /** Display name, or null when the author is gone or the name is missing. */
  readonly displayName: string | null;
  /** True when the comment was removed and replies still hold its place. */
  readonly deleted: boolean;
  /** Span the comment is attached to. */
  readonly anchor: TextAnchor;
  /** ISO timestamp used to order the list. */
  readonly createdAt: string;
};

/**
 * A comment the reader can show.
 */
export type ReaderComment = {
  /** Post id. */
  readonly id: string;
  /** Comment text, or the deleted placeholder. Empty when the post is voice only. */
  readonly body: string;
  /** Voice object path, or null when the post is text only or deleted. */
  readonly audioPath: string | null;
  /** Display name, "Former member.", or null when the comment was removed. */
  readonly authorLabel: string | null;
  /** Author, or null when the account or the comment was removed. */
  readonly authorId: string | null;
  /** True when the comment was removed and replies still hold its place. */
  readonly deleted: boolean;
  /** Span the comment is attached to. */
  readonly anchor: TextAnchor;
  /** ISO timestamp. */
  readonly createdAt: string;
};

/**
 * Comments split by whether the session still covers their span.
 */
export type PlacedComments = {
  /** Comments whose start and end verses a passage still covers, in time order. */
  readonly anchored: readonly ReaderComment[];
  /** Comments shown under "Unanchored", in time order. */
  readonly unanchored: readonly ReaderComment[];
};

/**
 * A comment body the database can store, or the reason it cannot.
 */
export type CommentBodyResult =
  | { readonly ok: true; readonly body: string }
  | { readonly ok: false; readonly message: string };

/**
 * A comment post succeeded, or the composer should show this message.
 */
export type PostCommentResult =
  { readonly ok: true } | { readonly ok: false; readonly message: string };

/**
 * Trims text and checks it against the comment length rule.
 *
 * @param value - Text from a field.
 * @param messages - What to show when the text is empty or too long.
 * @returns The stored body, or a message to show under the field.
 */
export function parseBoundedText(
  value: string,
  messages: { readonly empty: string; readonly tooLong: string },
): CommentBodyResult {
  const body = value.trim();
  if (body.length === 0) {
    return { ok: false, message: messages.empty };
  }
  if (body.length > MAX_COMMENT_BODY_LENGTH) {
    return { ok: false, message: messages.tooLong };
  }
  return { ok: true, body };
}

/**
 * Trims a comment and checks it against the database length rule.
 *
 * @param value - Text from the comment field.
 * @returns The stored body, or a message to show under the field.
 */
export function parseCommentBody(value: string): CommentBodyResult {
  return parseBoundedText(value, COMMENT_MESSAGES);
}

/**
 * A reason the anchor cannot be stored, or null when it can.
 * Tap selection already orders the words; this rejects a span the database would refuse.
 *
 * @param anchor - The span to store.
 * @returns A message for the composer, or null.
 */
export function commentAnchorError(anchor: TextAnchor): string | null {
  if (
    !isStoredOffset(anchor.startOffset) ||
    !isStoredOffset(anchor.endOffset)
  ) {
    return COMMENT_MESSAGES.couldNotPost;
  }
  if (!Number.isInteger(anchor.startRef) || !Number.isInteger(anchor.endRef)) {
    return COMMENT_MESSAGES.couldNotPost;
  }
  if (
    decodeVerseRef(anchor.startRef).book !== decodeVerseRef(anchor.endRef).book
  ) {
    return COMMENT_MESSAGES.sameBook;
  }
  const startsAfterEnd =
    anchor.startRef > anchor.endRef ||
    (anchor.startRef === anchor.endRef &&
      anchor.startOffset > anchor.endOffset);
  if (startsAfterEnd) {
    return COMMENT_MESSAGES.couldNotPost;
  }
  return null;
}

/**
 * The name shown on a comment. A missing author is "Former member."
 *
 * @param authorId - Author, or null when the account is gone.
 * @param displayName - Profile name, or null when none is available.
 * @returns The label next to the comment.
 */
export function commentAuthorLabel(
  authorId: string | null,
  displayName: string | null,
): string {
  if (
    authorId === null ||
    displayName === null ||
    displayName.trim().length === 0
  ) {
    return COMMENT_MESSAGES.formerMember;
  }
  return displayName;
}

/**
 * True when some passage covers `verseRef`, inclusive of both ends.
 *
 * @param passages - Ranges currently on the session.
 * @param verseRef - Verse to test.
 * @returns Whether a passage covers that verse.
 */
export function passageCoversRef(
  passages: readonly PassageSpan[],
  verseRef: number,
): boolean {
  return passages.some(
    (passage) => verseRef >= passage.startRef && verseRef <= passage.endRef,
  );
}

/**
 * True when the session still covers both ends of the anchor.
 * A comment is unanchored when either end is uncovered (`spec.md` §8.1).
 *
 * @param passages - Ranges currently on the session.
 * @param anchor - The comment's span.
 * @returns Whether the comment stays on its span.
 */
export function isAnchorCovered(
  passages: readonly PassageSpan[],
  anchor: TextAnchor,
): boolean {
  return (
    passageCoversRef(passages, anchor.startRef) &&
    passageCoversRef(passages, anchor.endRef)
  );
}

/**
 * Splits comments into those that still sit on a span and those that do not.
 *
 * @param passages - Ranges currently on the session.
 * @param comments - Comments the caller can read.
 * @returns Both lists, oldest first.
 */
export function placeComments(
  passages: readonly PassageSpan[],
  comments: readonly SessionComment[],
): PlacedComments {
  const anchored: ReaderComment[] = [];
  const unanchored: ReaderComment[] = [];
  for (const comment of sortComments(comments)) {
    const readerComment = toReaderComment(comment);
    if (isAnchorCovered(passages, comment.anchor)) {
      anchored.push(readerComment);
    } else {
      unanchored.push(readerComment);
    }
  }
  return { anchored, unanchored };
}

/**
 * True when a word should be drawn as part of the current tap or a saved comment.
 *
 * @param token - A word in the reader.
 * @param selection - The span being chosen, or null.
 * @param comments - Anchored comments. Unanchored comments are not highlighted.
 * @returns Whether the word is inside one of those spans.
 */
export function isWordHighlighted(
  token: WordToken,
  selection: TapSelection | null,
  comments: readonly { readonly anchor: TextAnchor }[],
): boolean {
  if (
    selection !== null &&
    isTokenInAnchor(token, anchorFromTapSelection(selection))
  ) {
    return true;
  }
  return comments.some((comment) => isTokenInAnchor(token, comment.anchor));
}

/**
 * Comments that end on one verse, in list order.
 *
 * @param comments - Anchored comments.
 * @param verseRef - Verse the span ends in.
 * @returns The comments to show after that verse.
 */
export function commentsEndingAt(
  comments: readonly ReaderComment[],
  verseRef: number,
): readonly ReaderComment[] {
  return comments.filter((comment) => comment.anchor.endRef === verseRef);
}

/**
 * True when an offset can be stored on a post.
 *
 * @param offset - Character offset.
 * @returns Whether it is a non-negative integer.
 */
function isStoredOffset(offset: number): boolean {
  return Number.isInteger(offset) && offset >= 0;
}

/**
 * Oldest first, then id, so equal timestamps stay stable.
 *
 * @param comments - Comments to order.
 * @returns A new array. The input is left unchanged.
 */
function sortComments(
  comments: readonly SessionComment[],
): readonly SessionComment[] {
  return [...comments].sort((left, right) => {
    if (left.createdAt !== right.createdAt) {
      return left.createdAt < right.createdAt ? -1 : 1;
    }
    return left.id < right.id ? -1 : 1;
  });
}

/**
 * Adds the author label a reader shows.
 *
 * @param comment - A stored comment.
 * @returns The same comment with a display label.
 */
export function toReaderComment(comment: SessionComment): ReaderComment {
  if (comment.deleted) {
    return {
      id: comment.id,
      body: COMMENT_MESSAGES.deleted,
      audioPath: null,
      authorLabel: null,
      authorId: null,
      deleted: true,
      anchor: comment.anchor,
      createdAt: comment.createdAt,
    };
  }
  return {
    id: comment.id,
    body: comment.body,
    audioPath: comment.audioPath,
    authorLabel: commentAuthorLabel(comment.authorId, comment.displayName),
    authorId: comment.authorId,
    deleted: false,
    anchor: comment.anchor,
    createdAt: comment.createdAt,
  };
}
