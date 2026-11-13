import { COMMENT_MESSAGES } from "../../../src/features/interaction/model/session-comments";
import {
  canDeleteThreadItem,
  nestReplies,
  parseReplyBody,
  REPLY_MESSAGES,
} from "../../../src/features/interaction/model/session-replies";
import type {
  ReaderReply,
  SessionReply,
} from "../../../src/features/interaction/model/session-replies";

/**
 * A reply on one comment.
 *
 * @param overrides - Fields that replace the defaults.
 * @returns A reply the nesting model can accept.
 */
function reply(overrides: Partial<SessionReply> = {}): SessionReply {
  return {
    id: "reply-1",
    postId: "post-1",
    parentReplyId: null,
    body: "A reply",
    audioPath: null,
    authorId: "member-1",
    displayName: "Ada",
    deleted: false,
    createdAt: "2026-11-09T12:00:00.000Z",
    ...overrides,
  };
}

/**
 * Every reply id in a tree, in display order.
 *
 * @param nodes - Nested replies.
 * @returns Ids, parents before children.
 */
function idsOf(nodes: readonly ReaderReply[]): string[] {
  return nodes.flatMap((node) => [node.id, ...idsOf(node.replies)]);
}

describe("parseReplyBody", () => {
  it("trims a reply and rejects an empty or oversized one", () => {
    expect(parseReplyBody("  Hello  ")).toEqual({ ok: true, body: "Hello" });
    expect(parseReplyBody("   ")).toEqual({
      ok: false,
      message: REPLY_MESSAGES.empty,
    });
    expect(parseReplyBody("a".repeat(4001))).toEqual({
      ok: false,
      message: REPLY_MESSAGES.tooLong,
    });
  });
});

describe("nestReplies", () => {
  it("nests a reply under a reply and keeps both on the comment", () => {
    const tree = nestReplies([
      reply({ id: "a", createdAt: "2026-11-09T12:00:00.000Z" }),
      reply({
        id: "c",
        parentReplyId: "b",
        createdAt: "2026-11-09T14:00:00.000Z",
      }),
      reply({
        id: "b",
        parentReplyId: "a",
        createdAt: "2026-11-09T13:00:00.000Z",
      }),
      reply({ id: "d", createdAt: "2026-11-09T15:00:00.000Z" }),
    ]);
    const roots = tree.get("post-1") ?? [];
    expect(roots.map((item) => item.id)).toEqual(["a", "d"]);
    expect(roots[0]?.replies.map((item) => item.id)).toEqual(["b"]);
    expect(roots[0]?.replies[0]?.replies.map((item) => item.id)).toEqual(["c"]);
  });

  it("replaces a deleted reply with the placeholder and no author", () => {
    const tree = nestReplies([
      reply({
        deleted: true,
        authorId: "member-1",
        displayName: "Ada",
        body: "secret",
        audioPath: "study/session/reply.m4a",
      }),
    ]);
    expect(tree.get("post-1")?.[0]).toMatchObject({
      deleted: true,
      authorId: null,
      authorLabel: null,
      audioPath: null,
      body: COMMENT_MESSAGES.deleted,
    });
  });

  it("shows a reply whose parent is missing on the comment", () => {
    const tree = nestReplies([reply({ id: "a", parentReplyId: "missing" })]);
    expect(tree.get("post-1")?.map((item) => item.id)).toEqual(["a"]);
  });

  it("shows a cycle once", () => {
    const tree = nestReplies([
      reply({ id: "a", parentReplyId: "b" }),
      reply({
        id: "b",
        parentReplyId: "a",
        createdAt: "2026-11-09T13:00:00.000Z",
      }),
    ]);
    const roots = tree.get("post-1") ?? [];
    expect(idsOf(roots).sort()).toEqual(["a", "b"]);
  });
});

describe("canDeleteThreadItem", () => {
  it("lets the author or a leader delete, and hides Delete on a tombstone", () => {
    expect(canDeleteThreadItem("member-1", false, "member-1", false)).toBe(
      true,
    );
    expect(canDeleteThreadItem("member-1", false, "member-2", false)).toBe(
      false,
    );
    expect(canDeleteThreadItem("member-1", false, "member-2", true)).toBe(true);
    expect(canDeleteThreadItem("member-1", true, "member-1", true)).toBe(false);
    expect(canDeleteThreadItem("member-1", false, null, false)).toBe(false);
  });
});
