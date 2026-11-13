import { encodeVerseRef } from "../../../src/lib/bible";
import {
  COMMENT_MESSAGES,
  MAX_COMMENT_BODY_LENGTH,
} from "../../../src/features/interaction/model/session-comments";
import type { ReaderComment } from "../../../src/features/interaction/model/session-comments";
import {
  canMakeQuestionPublic,
  mergeUnanchoredPosts,
  parseQuestionBody,
  placeQuestions,
  postsEndingAt,
  QUESTION_MESSAGES,
} from "../../../src/features/interaction/model/session-questions";
import type {
  ReaderQuestion,
  SessionQuestion,
} from "../../../src/features/interaction/model/session-questions";

const JOHN_1_1 = encodeVerseRef({ book: 43, chapter: 1, verse: 1 });
const JOHN_1_5 = encodeVerseRef({ book: 43, chapter: 1, verse: 5 });

const JOHN = [{ startRef: JOHN_1_1, endRef: JOHN_1_5 }];
const MEMBERS = ["member-1", "leader-1"];

/**
 * A question on a phrase in John 1:1.
 *
 * @param overrides - Fields that replace the defaults.
 * @returns A question the placement model can accept.
 */
function question(overrides: Partial<SessionQuestion> = {}): SessionQuestion {
  return {
    id: "question-1",
    body: "Who is the Word?",
    audioPath: null,
    authorId: "member-1",
    displayName: "Ada",
    deleted: false,
    isPublic: true,
    anchor: {
      startRef: JOHN_1_1,
      startOffset: 0,
      endRef: JOHN_1_1,
      endOffset: 6,
    },
    createdAt: "2026-11-11T12:00:00.000Z",
    ...overrides,
  };
}

/**
 * A reader comment used to order a mixed list.
 *
 * @param overrides - Fields that replace the defaults.
 * @returns A comment the merge can accept.
 */
function readerComment(overrides: Partial<ReaderComment> = {}): ReaderComment {
  return {
    id: "comment-1",
    body: "The Word was already there.",
    authorLabel: "Ada",
    authorId: "member-1",
    deleted: false,
    anchor: {
      startRef: JOHN_1_1,
      startOffset: 0,
      endRef: JOHN_1_1,
      endOffset: 6,
    },
    createdAt: "2026-11-11T11:00:00.000Z",
    ...overrides,
    audioPath: overrides.audioPath ?? null,
  };
}

describe("parseQuestionBody", () => {
  it("trims a question and rejects an empty or oversized one", () => {
    expect(parseQuestionBody("  Who?  ")).toEqual({ ok: true, body: "Who?" });
    expect(parseQuestionBody("   ")).toEqual({
      ok: false,
      message: QUESTION_MESSAGES.empty,
    });
    expect(parseQuestionBody("a".repeat(MAX_COMMENT_BODY_LENGTH + 1))).toEqual({
      ok: false,
      message: QUESTION_MESSAGES.tooLong,
    });
  });
});

describe("canMakeQuestionPublic", () => {
  it("lets the asker publish a private question, and no one else", () => {
    const privateQuestion = question({ isPublic: false });
    expect(canMakeQuestionPublic(privateQuestion, "member-1")).toBe(true);
    expect(canMakeQuestionPublic(privateQuestion, "leader-1")).toBe(false);
    expect(canMakeQuestionPublic(privateQuestion, null)).toBe(false);
    expect(
      canMakeQuestionPublic(question({ isPublic: true }), "member-1"),
    ).toBe(false);
    expect(
      canMakeQuestionPublic(
        question({ isPublic: false, deleted: true, authorId: null }),
        "member-1",
      ),
    ).toBe(false);
  });
});

describe("placeQuestions", () => {
  it("keeps a public question on its span, then lists it as unanchored when the passage is gone", () => {
    const posts = [question()];
    const covered = placeQuestions(JOHN, posts, MEMBERS, "leader-1");
    expect(covered.publicAnchored.map((item) => item.id)).toEqual([
      "question-1",
    ]);
    expect(covered.publicAnchored[0]).toMatchObject({
      authorLabel: "Ada",
      isPublic: true,
    });
    expect(covered.unanchored).toEqual([]);
    expect(covered.activePrivate).toEqual([]);

    const removed = placeQuestions([], posts, MEMBERS, "leader-1");
    expect(removed.publicAnchored).toEqual([]);
    expect(removed.unanchored.map((item) => item.id)).toEqual(["question-1"]);
  });

  it("puts a current member's private question on the active list, and drops it after they leave", () => {
    const posts = [
      question({
        id: "private-1",
        isPublic: false,
        body: "A private question",
      }),
    ];
    const whileMember = placeQuestions(JOHN, posts, MEMBERS, "leader-1");
    expect(whileMember.publicAnchored).toEqual([]);
    expect(whileMember.activePrivate.map((item) => item.body)).toEqual([
      "A private question",
    ]);

    const afterLeave = placeQuestions(JOHN, posts, ["leader-1"], "leader-1");
    expect(afterLeave.activePrivate).toEqual([]);
    expect(afterLeave.publicAnchored).toEqual([]);
    expect(afterLeave.unanchored).toEqual([]);
  });

  it("hides another member's private question until the member list has loaded", () => {
    const posts = [question({ id: "private-1", isPublic: false })];
    const loading = placeQuestions(JOHN, posts, null, "leader-1");
    expect(loading.activePrivate).toEqual([]);

    const asker = placeQuestions(JOHN, posts, null, "member-1");
    expect(asker.activePrivate.map((item) => item.id)).toEqual(["private-1"]);
  });

  it("keeps a private tombstone so replies under a deleted question remain", () => {
    const posts = [
      question({
        id: "private-1",
        isPublic: false,
        deleted: true,
        authorId: null,
        displayName: null,
        body: "",
      }),
    ];
    const placed = placeQuestions(JOHN, posts, ["leader-1"], "leader-1");
    expect(placed.activePrivate[0]).toMatchObject({
      deleted: true,
      authorLabel: null,
      body: COMMENT_MESSAGES.deleted,
    });
  });

  it("lists an unanchored private question under Unanchored while the asker is still a member", () => {
    const posts = [question({ id: "private-1", isPublic: false })];
    const placed = placeQuestions([], posts, MEMBERS, "leader-1");
    expect(placed.activePrivate).toEqual([]);
    expect(placed.unanchored.map((item) => item.id)).toEqual(["private-1"]);

    const afterLeave = placeQuestions([], posts, ["leader-1"], "leader-1");
    expect(afterLeave.unanchored).toEqual([]);
  });

  it("keeps a public question from someone who left", () => {
    const posts = [question({ authorId: "member-1", displayName: "Ada" })];
    const placed = placeQuestions(JOHN, posts, ["leader-1"], "leader-1");
    expect(placed.publicAnchored.map((item) => item.authorLabel)).toEqual([
      "Ada",
    ]);
  });
});

describe("postsEndingAt", () => {
  it("orders a comment and a public question on the same verse by time", () => {
    const comment = readerComment();
    const later = readerQuestion({
      id: "question-9",
      createdAt: "2026-11-11T13:00:00.000Z",
    });
    const posts = postsEndingAt([comment], [later], JOHN_1_1);
    expect(
      posts.map((post) =>
        post.kind === "comment" ? post.comment.id : post.question.id,
      ),
    ).toEqual(["comment-1", "question-9"]);
    expect(postsEndingAt([comment], [later], JOHN_1_5)).toEqual([]);
  });
});

describe("mergeUnanchoredPosts", () => {
  it("mixes unanchored comments and questions in time order", () => {
    const posts = mergeUnanchoredPosts(
      [
        readerComment({
          id: "comment-2",
          createdAt: "2026-11-11T15:00:00.000Z",
        }),
      ],
      [
        readerQuestion({
          id: "question-2",
          createdAt: "2026-11-11T14:00:00.000Z",
        }),
      ],
    );
    expect(posts.map((post) => post.kind)).toEqual(["question", "comment"]);
  });
});

/**
 * A reader question used to order a mixed list.
 *
 * @param overrides - Fields that replace the defaults.
 * @returns A question the merge can accept.
 */
function readerQuestion(
  overrides: Partial<ReaderQuestion> = {},
): ReaderQuestion {
  const comment = readerComment({
    id: "question-1",
    body: "Who is the Word?",
  });
  return {
    ...comment,
    isPublic: true,
    ...overrides,
    audioPath: overrides.audioPath ?? comment.audioPath,
  };
}
