import { getSupabase } from "../../lib/supabase";
import { CommentsRequestError } from "./model/comments-error";
import {
  COMMENT_MESSAGES,
  commentAnchorError,
  parseCommentBody,
} from "./model/session-comments";
import type {
  PostCommentResult,
  SessionComment,
} from "./model/session-comments";
import { parseReplyBody, REPLY_MESSAGES } from "./model/session-replies";
import type {
  ReplyResult,
  SessionDiscussion,
  SessionReply,
} from "./model/session-replies";
import type { TextAnchor } from "./model/text-anchor";

/**
 * Lists public comments on one session and the replies on those comments.
 *
 * @param sessionId - Session whose discussion to read.
 * @returns Comments and replies the caller can read.
 * @throws {CommentsRequestError} When the discussion or names cannot be loaded.
 */
export async function listSessionDiscussion(
  sessionId: string,
): Promise<SessionDiscussion> {
  if (sessionId.length === 0) {
    throw new CommentsRequestError(COMMENT_MESSAGES.couldNotLoad);
  }

  try {
    const supabase = getSupabase();
    const posts = await supabase
      .from("posts")
      .select(
        "id, body, author_id, deleted_at, start_ref, start_offset, end_ref, end_offset, created_at",
      )
      .eq("session_id", sessionId)
      .eq("kind", "comment")
      .order("created_at", { ascending: true });

    if (posts.error || !posts.data) {
      throw new CommentsRequestError(COMMENT_MESSAGES.couldNotLoad);
    }

    const replyRows = await listReplyRows(posts.data.map((row) => row.id));
    const authorIds = [
      ...new Set(
        [...posts.data, ...replyRows].flatMap((row) =>
          row.author_id ? [row.author_id] : [],
        ),
      ),
    ];
    const names = await readDisplayNames(authorIds);
    return {
      comments: posts.data.map((row) => toSessionComment(row, names)),
      replies: replyRows.map((row) => toSessionReply(row, names)),
    };
  } catch (error) {
    if (error instanceof CommentsRequestError) {
      throw error;
    }
    throw new CommentsRequestError(COMMENT_MESSAGES.couldNotLoad);
  }
}

/**
 * Inserts a public comment on a span. The database allows this only for a
 * member of a published session, on verses a passage still covers.
 *
 * @param sessionId - Session that will own the comment.
 * @param authorId - Signed-in author. Stored as `author_id`.
 * @param anchor - Span chosen by two word taps.
 * @param body - Text from the comment field.
 * @returns Whether the comment was saved.
 */
export async function createSessionComment(
  sessionId: string,
  authorId: string,
  anchor: TextAnchor,
  body: string,
): Promise<PostCommentResult> {
  const parsed = parseCommentBody(body);
  if (!parsed.ok) {
    return parsed;
  }
  const anchorError = commentAnchorError(anchor);
  if (anchorError) {
    return { ok: false, message: anchorError };
  }
  if (sessionId.length === 0 || authorId.length === 0) {
    return { ok: false, message: COMMENT_MESSAGES.couldNotPost };
  }

  try {
    const { error } = await getSupabase().from("posts").insert({
      session_id: sessionId,
      author_id: authorId,
      kind: "comment",
      body: parsed.body,
      start_ref: anchor.startRef,
      start_offset: anchor.startOffset,
      end_ref: anchor.endRef,
      end_offset: anchor.endOffset,
    });
    if (error) {
      return { ok: false, message: COMMENT_MESSAGES.couldNotPost };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: COMMENT_MESSAGES.couldNotPost };
  }
}

/**
 * Inserts a reply on a comment, or under another reply on that comment.
 *
 * @param postId - Comment that will own the reply.
 * @param parentReplyId - Reply to nest under, or null to sit on the comment.
 * @param authorId - Signed-in author. Stored as `author_id`.
 * @param body - Text from the reply field.
 * @returns Whether the reply was saved.
 */
export async function createReply(
  postId: string,
  parentReplyId: string | null,
  authorId: string,
  body: string,
): Promise<ReplyResult> {
  const parsed = parseReplyBody(body);
  if (!parsed.ok) {
    return parsed;
  }
  if (
    postId.length === 0 ||
    authorId.length === 0 ||
    (parentReplyId !== null && parentReplyId.length === 0)
  ) {
    return { ok: false, message: REPLY_MESSAGES.couldNotPost };
  }

  try {
    const { error } = await getSupabase().from("replies").insert({
      post_id: postId,
      parent_reply_id: parentReplyId,
      author_id: authorId,
      body: parsed.body,
    });
    if (error) {
      return { ok: false, message: REPLY_MESSAGES.couldNotPost };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: REPLY_MESSAGES.couldNotPost };
  }
}

/**
 * Deletes a comment. A comment that still has replies stays as a tombstone.
 *
 * @param postId - Comment to delete.
 * @returns Whether the comment was removed or marked deleted.
 */
export async function deleteSessionComment(
  postId: string,
): Promise<ReplyResult> {
  return deleteThreadRow("posts", postId);
}

/**
 * Deletes a reply. A reply that still has replies stays as a tombstone.
 *
 * @param replyId - Reply to delete.
 * @returns Whether the reply was removed or marked deleted.
 */
export async function deleteReply(replyId: string): Promise<ReplyResult> {
  return deleteThreadRow("replies", replyId);
}

/**
 * Loads replies for the comments already read.
 *
 * @param postIds - Comment ids. Empty skips the request.
 * @returns Reply rows the caller can read.
 * @throws {CommentsRequestError} When the replies cannot be loaded.
 */
async function listReplyRows(postIds: readonly string[]): Promise<
  readonly {
    readonly id: string;
    readonly post_id: string;
    readonly parent_reply_id: string | null;
    readonly body: string;
    readonly author_id: string | null;
    readonly deleted_at: string | null;
    readonly created_at: string;
  }[]
> {
  if (postIds.length === 0) {
    return [];
  }
  const { data, error } = await getSupabase()
    .from("replies")
    .select(
      "id, post_id, parent_reply_id, body, author_id, deleted_at, created_at",
    )
    .in("post_id", [...postIds])
    .order("created_at", { ascending: true });
  if (error || !data) {
    throw new CommentsRequestError(COMMENT_MESSAGES.couldNotLoad);
  }
  return data;
}

/**
 * Deletes one comment or reply, then checks that it is gone or tombstoned.
 * A refused delete removes no row and leaves `deleted_at` empty.
 *
 * @param table - `posts` or `replies`.
 * @param id - Row to delete.
 * @returns Whether the row was removed or marked deleted.
 */
async function deleteThreadRow(
  table: "posts" | "replies",
  id: string,
): Promise<ReplyResult> {
  if (id.length === 0) {
    return { ok: false, message: REPLY_MESSAGES.couldNotDelete };
  }

  try {
    const supabase = getSupabase();
    const removed = await supabase.from(table).delete().eq("id", id);
    if (removed.error) {
      return { ok: false, message: REPLY_MESSAGES.couldNotDelete };
    }
    const after = await supabase
      .from(table)
      .select("deleted_at")
      .eq("id", id)
      .maybeSingle();
    if (after.error) {
      return { ok: false, message: REPLY_MESSAGES.couldNotDelete };
    }
    if (after.data !== null && after.data.deleted_at === null) {
      return { ok: false, message: REPLY_MESSAGES.couldNotDelete };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: REPLY_MESSAGES.couldNotDelete };
  }
}

/**
 * Loads display names for the authors of comments the caller can read.
 *
 * @param authorIds - Distinct author ids. Empty skips the request.
 * @returns Names keyed by user id.
 * @throws {CommentsRequestError} When the profiles cannot be read.
 */
async function readDisplayNames(
  authorIds: readonly string[],
): Promise<ReadonlyMap<string, string>> {
  if (authorIds.length === 0) {
    return new Map();
  }

  const { data, error } = await getSupabase()
    .from("profiles")
    .select("id, display_name")
    .in("id", [...authorIds]);
  if (error || !data) {
    throw new CommentsRequestError(COMMENT_MESSAGES.couldNotLoad);
  }

  return new Map(data.map((row) => [row.id, row.display_name]));
}

/**
 * Maps one post row to a comment. A missing profile becomes a null display name.
 *
 * @param row - Columns selected from `posts`.
 * @param names - Display names for authors still on the posts.
 * @returns The comment the placement model accepts.
 */
function toSessionComment(
  row: {
    readonly id: string;
    readonly body: string;
    readonly author_id: string | null;
    readonly deleted_at: string | null;
    readonly start_ref: number;
    readonly start_offset: number;
    readonly end_ref: number;
    readonly end_offset: number;
    readonly created_at: string;
  },
  names: ReadonlyMap<string, string>,
): SessionComment {
  return {
    id: row.id,
    body: row.body,
    authorId: row.author_id,
    displayName:
      row.author_id === null ? null : (names.get(row.author_id) ?? null),
    deleted: row.deleted_at !== null,
    anchor: {
      startRef: row.start_ref,
      startOffset: row.start_offset,
      endRef: row.end_ref,
      endOffset: row.end_offset,
    },
    createdAt: row.created_at,
  };
}

/**
 * Maps one reply row. A missing profile becomes a null display name.
 *
 * @param row - Columns selected from `replies`.
 * @param names - Display names for authors still on the replies.
 * @returns The reply the nesting model accepts.
 */
function toSessionReply(
  row: {
    readonly id: string;
    readonly post_id: string;
    readonly parent_reply_id: string | null;
    readonly body: string;
    readonly author_id: string | null;
    readonly deleted_at: string | null;
    readonly created_at: string;
  },
  names: ReadonlyMap<string, string>,
): SessionReply {
  return {
    id: row.id,
    postId: row.post_id,
    parentReplyId: row.parent_reply_id,
    body: row.body,
    authorId: row.author_id,
    displayName:
      row.author_id === null ? null : (names.get(row.author_id) ?? null),
    deleted: row.deleted_at !== null,
    createdAt: row.created_at,
  };
}
