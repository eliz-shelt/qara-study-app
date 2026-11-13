import {
  commentAuthorLabel,
  COMMENT_MESSAGES,
  parseBoundedText,
} from "./session-comments";
import type { CommentBodyResult, SessionComment } from "./session-comments";
import type { SessionQuestion } from "./session-questions";

/**
 * Messages the reader shows for replies.
 */
export const REPLY_MESSAGES = {
  couldNotPost: "Could not post that reply. Try again.",
  couldNotDelete: "Could not delete that. Try again.",
  empty: "Write a reply before posting.",
  tooLong: "That reply is too long.",
} as const;

/**
 * A reply row plus the author's display name, before it is nested.
 */
export type SessionReply = {
  /** Reply id. */
  readonly id: string;
  /** Comment this reply belongs to. */
  readonly postId: string;
  /** Parent reply, or null when this reply sits on the comment. */
  readonly parentReplyId: string | null;
  /** Reply text. Empty when the reply is voice only. */
  readonly body: string;
  /** Voice object path, or null when the reply is text only. */
  readonly audioPath: string | null;
  /** Author, or null after the account is deleted or the reply is removed. */
  readonly authorId: string | null;
  /** Display name, or null when the author is gone or the name is missing. */
  readonly displayName: string | null;
  /** True when the reply was removed and replies still hold its place. */
  readonly deleted: boolean;
  /** ISO timestamp used to order the list. */
  readonly createdAt: string;
};

/**
 * A reply the reader can show, with the replies nested under it.
 */
export type ReaderReply = {
  /** Reply id. */
  readonly id: string;
  /** Reply text, or the deleted placeholder. Empty when the reply is voice only. */
  readonly body: string;
  /** Voice object path, or null when the reply is text only or deleted. */
  readonly audioPath: string | null;
  /** Display name, "Former member.", or null when the reply was removed. */
  readonly authorLabel: string | null;
  /** Author, or null when the account or the reply was removed. */
  readonly authorId: string | null;
  /** True when the reply was removed and replies still hold its place. */
  readonly deleted: boolean;
  /** ISO timestamp. */
  readonly createdAt: string;
  /** Replies nested under this one, oldest first. */
  readonly replies: readonly ReaderReply[];
};

/**
 * Comments, questions, and the replies that stay on those posts.
 */
export type SessionDiscussion = {
  /** Comments the caller can read. */
  readonly comments: readonly SessionComment[];
  /** Questions the caller can read. Private questions are limited by the database. */
  readonly questions: readonly SessionQuestion[];
  /** Replies on those comments and questions. */
  readonly replies: readonly SessionReply[];
};

/**
 * A reply post or delete succeeded, or the screen should show this message.
 */
export type ReplyResult =
  { readonly ok: true } | { readonly ok: false; readonly message: string };

/**
 * Trims a reply and checks it against the database length rule.
 *
 * @param value - Text from the reply field.
 * @returns The stored body, or a message to show under the field.
 */
export function parseReplyBody(value: string): CommentBodyResult {
  return parseBoundedText(value, REPLY_MESSAGES);
}

/**
 * True when this person may delete the comment or reply.
 * The database is the guard. This only decides whether to show Delete.
 *
 * @param authorId - Author of the row, or null.
 * @param deleted - True when the row is already a tombstone.
 * @param viewerId - Signed-in user, or null.
 * @param canModerate - True when the viewer leads the study.
 * @returns Whether Delete is offered.
 */
export function canDeleteThreadItem(
  authorId: string | null,
  deleted: boolean,
  viewerId: string | null,
  canModerate: boolean,
): boolean {
  if (deleted) {
    return false;
  }
  if (canModerate) {
    return true;
  }
  return viewerId !== null && authorId === viewerId;
}

/**
 * Nests replies under each comment. A reply whose parent is missing is shown
 * on the comment, so a broken parent does not hide it. A cycle is shown once.
 *
 * @param replies - Replies the caller can read.
 * @returns Replies for each post id, oldest first at every level.
 */
export function nestReplies(
  replies: readonly SessionReply[],
): ReadonlyMap<string, readonly ReaderReply[]> {
  const ordered = sortReplies(replies);
  const ids = new Set(ordered.map((reply) => reply.id));
  const children = new Map<string, SessionReply[]>();
  const roots: SessionReply[] = [];

  for (const reply of ordered) {
    const parentId = reply.parentReplyId;
    if (parentId !== null && ids.has(parentId)) {
      const list = children.get(parentId) ?? [];
      list.push(reply);
      children.set(parentId, list);
    } else {
      roots.push(reply);
    }
  }

  const seen = new Set<string>();
  const byPost = new Map<string, ReaderReply[]>();

  /**
   * Appends one reply tree to its comment.
   *
   * @param postId - Comment that owns the tree.
   * @param node - The tree to append.
   */
  function add(postId: string, node: ReaderReply): void {
    const list = byPost.get(postId) ?? [];
    list.push(node);
    byPost.set(postId, list);
  }

  /**
   * Builds one reply and the replies under it. A node already in `stack` is
   * skipped, which stops a cycle.
   *
   * @param reply - The reply to show.
   * @param stack - Ancestors already on this path.
   * @returns The reply tree, or null when `reply` is already an ancestor.
   */
  function walk(
    reply: SessionReply,
    stack: ReadonlySet<string>,
  ): ReaderReply | null {
    if (stack.has(reply.id)) {
      return null;
    }
    seen.add(reply.id);
    const next = new Set(stack);
    next.add(reply.id);
    const nested = (children.get(reply.id) ?? []).flatMap((child) => {
      const node = walk(child, next);
      return node === null ? [] : [node];
    });
    return { ...presentReply(reply), replies: nested };
  }

  for (const reply of roots) {
    const node = walk(reply, new Set());
    if (node !== null) {
      add(reply.postId, node);
    }
  }
  for (const reply of ordered) {
    if (seen.has(reply.id)) {
      continue;
    }
    const node = walk(reply, new Set());
    if (node !== null) {
      add(reply.postId, node);
    }
  }
  return byPost;
}

/**
 * Oldest first, then id, so equal timestamps stay stable.
 *
 * @param replies - Replies to order.
 * @returns A new array. The input is left unchanged.
 */
function sortReplies(
  replies: readonly SessionReply[],
): readonly SessionReply[] {
  return [...replies].sort((left, right) => {
    if (left.createdAt !== right.createdAt) {
      return left.createdAt < right.createdAt ? -1 : 1;
    }
    return left.id < right.id ? -1 : 1;
  });
}

/**
 * The text and name a reader shows for one reply.
 *
 * @param reply - A stored reply.
 * @returns Display fields. A deleted reply has no author.
 */
function presentReply(reply: SessionReply): Omit<ReaderReply, "replies"> {
  if (reply.deleted) {
    return {
      id: reply.id,
      body: COMMENT_MESSAGES.deleted,
      audioPath: null,
      authorLabel: null,
      authorId: null,
      deleted: true,
      createdAt: reply.createdAt,
    };
  }
  return {
    id: reply.id,
    body: reply.body,
    audioPath: reply.audioPath,
    authorLabel: commentAuthorLabel(reply.authorId, reply.displayName),
    authorId: reply.authorId,
    deleted: false,
    createdAt: reply.createdAt,
  };
}
