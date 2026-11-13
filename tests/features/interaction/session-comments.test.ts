import { encodeVerseRef } from "../../../src/lib/bible";
import {
  COMMENT_MESSAGES,
  commentAnchorError,
  commentAuthorLabel,
  commentsEndingAt,
  isAnchorCovered,
  isWordHighlighted,
  MAX_COMMENT_BODY_LENGTH,
  parseCommentBody,
  placeComments,
} from "../../../src/features/interaction/model/session-comments";
import type { SessionComment } from "../../../src/features/interaction/model/session-comments";
import {
  anchorFromTokens,
  selectTappedWord,
  tokenizeVerse,
} from "../../../src/features/interaction/model/text-anchor";

const JOHN_1_1 = encodeVerseRef({ book: 43, chapter: 1, verse: 1 });
const JOHN_1_5 = encodeVerseRef({ book: 43, chapter: 1, verse: 5 });
const PSALM_23_1 = encodeVerseRef({ book: 19, chapter: 23, verse: 1 });

const JOHN = [{ startRef: JOHN_1_1, endRef: JOHN_1_5 }];

/**
 * A comment on a phrase in John 1:1.
 *
 * @param overrides - Fields that replace the defaults.
 * @returns A comment the placement model can accept.
 */
function comment(overrides: Partial<SessionComment> = {}): SessionComment {
  return {
    id: "comment-1",
    body: "The Word was already there.",
    audioPath: null,
    authorId: "member-1",
    displayName: "Ada",
    deleted: false,
    anchor: {
      startRef: JOHN_1_1,
      startOffset: 0,
      endRef: JOHN_1_1,
      endOffset: 6,
    },
    createdAt: "2026-11-09T12:00:00.000Z",
    ...overrides,
  };
}

describe("parseCommentBody", () => {
  it("trims a comment and rejects an empty or oversized one", () => {
    expect(parseCommentBody("  Hello  ")).toEqual({ ok: true, body: "Hello" });
    expect(parseCommentBody("   ")).toEqual({
      ok: false,
      message: COMMENT_MESSAGES.empty,
    });
    expect(parseCommentBody("a".repeat(MAX_COMMENT_BODY_LENGTH))).toEqual({
      ok: true,
      body: "a".repeat(MAX_COMMENT_BODY_LENGTH),
    });
    expect(parseCommentBody("a".repeat(MAX_COMMENT_BODY_LENGTH + 1))).toEqual({
      ok: false,
      message: COMMENT_MESSAGES.tooLong,
    });
  });
});

describe("commentAnchorError", () => {
  it("accepts a phrase in one verse and rejects a span across books", () => {
    expect(
      commentAnchorError({
        startRef: JOHN_1_1,
        startOffset: 0,
        endRef: JOHN_1_1,
        endOffset: 2,
      }),
    ).toBeNull();
    expect(
      commentAnchorError({
        startRef: JOHN_1_1,
        startOffset: 0,
        endRef: PSALM_23_1,
        endOffset: 3,
      }),
    ).toBe(COMMENT_MESSAGES.sameBook);
  });
});

describe("commentAuthorLabel", () => {
  it("uses the display name, and Former member when the author is gone", () => {
    expect(commentAuthorLabel("member-1", "Ada")).toBe("Ada");
    expect(commentAuthorLabel(null, "Ada")).toBe(COMMENT_MESSAGES.formerMember);
    expect(commentAuthorLabel("member-1", null)).toBe(
      COMMENT_MESSAGES.formerMember,
    );
  });

  it("hides the author of a deleted comment and shows the placeholder", () => {
    const placed = placeComments(JOHN, [
      comment({
        deleted: true,
        authorId: "member-1",
        displayName: "Ada",
        body: "secret",
        audioPath: `${"a".repeat(8)}-0000-4000-8000-000000000001/session/post.m4a`,
      }),
    ]);
    expect(placed.anchored[0]).toMatchObject({
      deleted: true,
      authorId: null,
      authorLabel: null,
      audioPath: null,
      body: COMMENT_MESSAGES.deleted,
    });
  });
});

describe("placeComments", () => {
  it("keeps a John 1:1 phrase on its span, then lists it as unanchored when the passage is gone", () => {
    const posts = [comment()];
    const covered = placeComments(JOHN, posts);
    expect(covered.anchored.map((item) => item.authorLabel)).toEqual(["Ada"]);
    expect(covered.unanchored).toEqual([]);

    const removed = placeComments([], posts);
    expect(removed.anchored).toEqual([]);
    expect(removed.unanchored.map((item) => item.id)).toEqual(["comment-1"]);

    const restored = placeComments(JOHN, posts);
    expect(restored.anchored.map((item) => item.id)).toEqual(["comment-1"]);
    expect(restored.unanchored).toEqual([]);
  });

  it("is unanchored when only one end of the span is still covered", () => {
    const posts = [
      comment({
        anchor: {
          startRef: JOHN_1_1,
          startOffset: 0,
          endRef: JOHN_1_5,
          endOffset: 4,
        },
      }),
    ];
    const endRemoved = placeComments(
      [{ startRef: JOHN_1_1, endRef: JOHN_1_1 }],
      posts,
    );
    expect(endRemoved.anchored).toEqual([]);
    expect(
      isAnchorCovered(
        [{ startRef: JOHN_1_1, endRef: JOHN_1_5 }],
        posts[0].anchor,
      ),
    ).toBe(true);
  });

  it("orders comments by time", () => {
    const placed = placeComments(JOHN, [
      comment({ id: "later", createdAt: "2026-11-09T13:00:00.000Z" }),
      comment({ id: "earlier", createdAt: "2026-11-09T11:00:00.000Z" }),
    ]);
    expect(placed.anchored.map((item) => item.id)).toEqual([
      "earlier",
      "later",
    ]);
    expect(
      commentsEndingAt(placed.anchored, JOHN_1_1).map((item) => item.id),
    ).toEqual(["earlier", "later"]);
  });
});

describe("isWordHighlighted", () => {
  const [inWord, the, beginning] = tokenizeVerse({
    ref: JOHN_1_1,
    text: "In the beginning",
  });

  it("highlights the tapped phrase and a saved comment on that phrase", () => {
    const selection = selectTappedWord(selectTappedWord(null, inWord), the);
    expect(isWordHighlighted(inWord, selection, [])).toBe(true);
    expect(isWordHighlighted(beginning, selection, [])).toBe(false);

    const anchor = anchorFromTokens(inWord, the);
    expect(isWordHighlighted(the, null, [{ anchor }])).toBe(true);
    expect(isWordHighlighted(beginning, null, [{ anchor }])).toBe(false);
  });
});
