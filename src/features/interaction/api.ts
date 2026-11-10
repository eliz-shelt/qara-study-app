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
import type { TextAnchor } from "./model/text-anchor";

/**
 * Lists public comments on one session, with each author's display name.
 *
 * @param sessionId - Session whose comments to read.
 * @returns Comments the caller can read, oldest first.
 * @throws {CommentsRequestError} When the comments or names cannot be loaded.
 */
export async function listSessionComments(
  sessionId: string,
): Promise<readonly SessionComment[]> {
  if (sessionId.length === 0) {
    throw new CommentsRequestError(COMMENT_MESSAGES.couldNotLoad);
  }

  try {
    const supabase = getSupabase();
    const posts = await supabase
      .from("posts")
      .select(
        "id, body, author_id, start_ref, start_offset, end_ref, end_offset, created_at",
      )
      .eq("session_id", sessionId)
      .eq("kind", "comment")
      .order("created_at", { ascending: true });

    if (posts.error || !posts.data) {
      throw new CommentsRequestError(COMMENT_MESSAGES.couldNotLoad);
    }

    const authorIds = [
      ...new Set(
        posts.data.flatMap((row) => (row.author_id ? [row.author_id] : [])),
      ),
    ];
    const names = await readDisplayNames(authorIds);
    return posts.data.map((row) => toSessionComment(row, names));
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
    anchor: {
      startRef: row.start_ref,
      startOffset: row.start_offset,
      endRef: row.end_ref,
      endOffset: row.end_offset,
    },
    createdAt: row.created_at,
  };
}
