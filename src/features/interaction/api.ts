import { getSupabase } from "../../lib/supabase";
import { CommentsRequestError } from "./model/comments-error";
import {
  OWN_REACTION_COLUMNS,
  parseOwnReactions,
  parseReactionCounts,
  REACTION_MESSAGES,
  ReactionsRequestError,
} from "./model/verse-reactions";
import type {
  OwnReaction,
  ReactionCount,
  ReactionType,
  ReactionWriteResult,
  VerseReactionWrite,
} from "./model/verse-reactions";
import {
  COMMENT_MESSAGES,
  commentAnchorError,
  parseCommentBody,
} from "./model/session-comments";
import type {
  PostCommentResult,
  SessionComment,
} from "./model/session-comments";
import {
  parseQuestionBody,
  QUESTION_MESSAGES,
} from "./model/session-questions";
import type {
  QuestionWriteResult,
  SessionQuestion,
} from "./model/session-questions";
import { parseReplyBody, REPLY_MESSAGES } from "./model/session-replies";
import type {
  ReplyResult,
  SessionDiscussion,
  SessionReply,
} from "./model/session-replies";
import type { TextAnchor } from "./model/text-anchor";

/**
 * Lists comments and questions on one session, and the replies on those posts.
 * The database hides a private question from members who are not the asker or a leader.
 *
 * @param sessionId - Session whose discussion to read.
 * @returns Comments, questions, and replies the caller can read.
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
        "id, body, author_id, deleted_at, start_ref, start_offset, end_ref, end_offset, created_at, kind, is_public",
      )
      .eq("session_id", sessionId)
      .order("created_at", { ascending: true });

    if (posts.error || !posts.data) {
      throw new CommentsRequestError(COMMENT_MESSAGES.couldNotLoad);
    }

    const comments: PostRow[] = [];
    const questions: PostRow[] = [];
    for (const row of posts.data) {
      if (row.kind === "comment") {
        comments.push(row);
      } else if (row.kind === "question") {
        questions.push(row);
      } else {
        throw new CommentsRequestError(COMMENT_MESSAGES.couldNotLoad);
      }
    }

    const replyRows = await listReplyRows(
      [...comments, ...questions].map((row) => row.id),
    );
    const authorIds = [
      ...new Set(
        [...comments, ...questions, ...replyRows].flatMap((row) =>
          row.author_id ? [row.author_id] : [],
        ),
      ),
    ];
    const names = await readDisplayNames(authorIds);
    return {
      comments: comments.map((row) => toSessionComment(row, names)),
      questions: questions.map((row) => toSessionQuestion(row, names)),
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
 * Inserts a question on a span. `isPublic` false is visible only to the asker
 * and the study's leaders. The database allows this only for a member of a
 * published session, on verses a passage still covers.
 *
 * @param sessionId - Session that will own the question.
 * @param authorId - Signed-in asker. Stored as `author_id`.
 * @param anchor - Span chosen by two word taps.
 * @param body - Text from the question field.
 * @param isPublic - True when every member may read the question.
 * @returns Whether the question was saved.
 */
export async function createSessionQuestion(
  sessionId: string,
  authorId: string,
  anchor: TextAnchor,
  body: string,
  isPublic: boolean,
): Promise<PostCommentResult> {
  const parsed = parseQuestionBody(body);
  if (!parsed.ok) {
    return parsed;
  }
  const anchorError = commentAnchorError(anchor);
  if (anchorError === COMMENT_MESSAGES.sameBook) {
    return { ok: false, message: anchorError };
  }
  if (anchorError) {
    return { ok: false, message: QUESTION_MESSAGES.couldNotPost };
  }
  if (sessionId.length === 0 || authorId.length === 0) {
    return { ok: false, message: QUESTION_MESSAGES.couldNotPost };
  }

  try {
    const { error } = await getSupabase().from("posts").insert({
      session_id: sessionId,
      author_id: authorId,
      kind: "question",
      is_public: isPublic,
      body: parsed.body,
      start_ref: anchor.startRef,
      start_offset: anchor.startOffset,
      end_ref: anchor.endRef,
      end_offset: anchor.endOffset,
    });
    if (error) {
      return { ok: false, message: QUESTION_MESSAGES.couldNotPost };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: QUESTION_MESSAGES.couldNotPost };
  }
}

/**
 * Makes one private question public. Only the asker can change visibility,
 * and a public question cannot be made private again.
 *
 * @param postId - Question to publish.
 * @returns Whether the question is now public.
 */
export async function makeQuestionPublic(
  postId: string,
): Promise<QuestionWriteResult> {
  if (postId.length === 0) {
    return { ok: false, message: QUESTION_MESSAGES.couldNotPublish };
  }

  try {
    const supabase = getSupabase();
    const updated = await supabase
      .from("posts")
      .update({ is_public: true })
      .eq("id", postId)
      .eq("kind", "question");
    if (updated.error) {
      return { ok: false, message: QUESTION_MESSAGES.couldNotPublish };
    }
    const after = await supabase
      .from("posts")
      .select("is_public, kind")
      .eq("id", postId)
      .maybeSingle();
    if (
      after.error ||
      after.data === null ||
      !after.data.is_public ||
      after.data.kind !== "question"
    ) {
      return { ok: false, message: QUESTION_MESSAGES.couldNotPublish };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: QUESTION_MESSAGES.couldNotPublish };
  }
}

/**
 * Inserts a reply on a comment or question, or under another reply on that post.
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
 * Columns selected from `posts` for the reader.
 */
type PostRow = {
  /** Post id. */
  readonly id: string;
  /** Comment or question text. */
  readonly body: string;
  /** Author, or null when the account or the post was removed. */
  readonly author_id: string | null;
  /** Set when the post is a tombstone. */
  readonly deleted_at: string | null;
  /** Verse where the span starts. */
  readonly start_ref: number;
  /** Inclusive offset in the start verse. */
  readonly start_offset: number;
  /** Verse where the span ends. */
  readonly end_ref: number;
  /** Exclusive offset in the end verse. */
  readonly end_offset: number;
  /** ISO timestamp. */
  readonly created_at: string;
  /** `comment` or `question`. */
  readonly kind: string;
  /** False for a private question. */
  readonly is_public: boolean;
};

/**
 * Maps one post row to a comment. A missing profile becomes a null display name.
 *
 * @param row - Columns selected from `posts`.
 * @param names - Display names for authors still on the posts.
 * @returns The comment the placement model accepts.
 */
function toSessionComment(
  row: PostRow,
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
 * Maps one post row to a question. A missing profile becomes a null display name.
 *
 * @param row - Columns selected from `posts`.
 * @param names - Display names for authors still on the posts.
 * @returns The question the placement model accepts.
 */
function toSessionQuestion(
  row: PostRow,
  names: ReadonlyMap<string, string>,
): SessionQuestion {
  return {
    ...toSessionComment(row, names),
    isPublic: row.is_public,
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

/**
 * Counts and the caller's own reactions for one published session.
 */
export type SessionReactions = {
  /** Totals from `reaction_counts`. */
  readonly counts: readonly ReactionCount[];
  /** The caller's rows. */
  readonly own: readonly OwnReaction[];
};

/**
 * Loads reaction counts and the caller's own choices. Counts never include a
 * user id. The own-row query asks only for the verse and the type.
 *
 * @param sessionId - Session being read.
 * @returns Counts and the caller's reactions.
 * @throws {ReactionsRequestError} When either read fails or a row is unusable.
 */
export async function listSessionReactions(
  sessionId: string,
): Promise<SessionReactions> {
  if (sessionId.length === 0) {
    throw new ReactionsRequestError(REACTION_MESSAGES.couldNotLoad);
  }

  try {
    const supabase = getSupabase();
    const [counts, own] = await Promise.all([
      supabase.rpc("reaction_counts", { session_id: sessionId }),
      supabase
        .from("reactions")
        .select(OWN_REACTION_COLUMNS)
        .eq("session_id", sessionId),
    ]);
    if (counts.error || !counts.data || own.error || !own.data) {
      throw new ReactionsRequestError(REACTION_MESSAGES.couldNotLoad);
    }
    const parsedCounts = parseReactionCounts(counts.data);
    const parsedOwn = parseOwnReactions(own.data);
    if (!parsedCounts || !parsedOwn) {
      throw new ReactionsRequestError(REACTION_MESSAGES.couldNotLoad);
    }
    return { counts: parsedCounts, own: parsedOwn };
  } catch (error) {
    if (error instanceof ReactionsRequestError) {
      throw error;
    }
    throw new ReactionsRequestError(REACTION_MESSAGES.couldNotLoad);
  }
}

/**
 * Saves the caller's reaction on each verse. A null type clears it. An
 * existing row is updated; a new type is inserted with the caller's id.
 *
 * @param sessionId - Session that owns the verses.
 * @param userId - Signed-in member. Stored only on insert.
 * @param writes - One change per verse.
 * @returns Whether every write was saved.
 */
export async function saveVerseReactions(
  sessionId: string,
  userId: string,
  writes: readonly VerseReactionWrite[],
): Promise<ReactionWriteResult> {
  if (sessionId.length === 0 || userId.length === 0 || writes.length === 0) {
    return { ok: false, message: REACTION_MESSAGES.couldNotSave };
  }

  try {
    const supabase = getSupabase();
    for (const write of writes) {
      const saved =
        write.type === null
          ? await clearVerseReaction(supabase, sessionId, write.verseRef)
          : await setVerseReaction(
              supabase,
              sessionId,
              userId,
              write.verseRef,
              write.type,
            );
      if (!saved) {
        return { ok: false, message: REACTION_MESSAGES.couldNotSave };
      }
    }
    return { ok: true };
  } catch {
    return { ok: false, message: REACTION_MESSAGES.couldNotSave };
  }
}

/**
 * Sets the caller's type on one verse, updating the existing row when there is one.
 *
 * @param supabase - Client for this request.
 * @param sessionId - Session that owns the verse.
 * @param userId - Signed-in member, sent only when inserting.
 * @param verseRef - Verse to react to.
 * @param type - Type to store.
 * @returns Whether the row was updated or inserted.
 */
async function setVerseReaction(
  supabase: ReturnType<typeof getSupabase>,
  sessionId: string,
  userId: string,
  verseRef: number,
  type: ReactionType,
): Promise<boolean> {
  const updated = await supabase
    .from("reactions")
    .update({ type })
    .eq("session_id", sessionId)
    .eq("verse_ref", verseRef)
    .select(OWN_REACTION_COLUMNS);
  if (updated.error || !updated.data) {
    return false;
  }
  if (updated.data.length > 0) {
    return true;
  }

  const inserted = await supabase.from("reactions").insert({
    session_id: sessionId,
    verse_ref: verseRef,
    user_id: userId,
    type,
  });
  return !inserted.error;
}

/**
 * Removes the caller's reaction on one verse. Other members' rows stay.
 *
 * @param supabase - Client for this request.
 * @param sessionId - Session that owns the verse.
 * @param verseRef - Verse to clear.
 * @returns Whether the delete was accepted.
 */
async function clearVerseReaction(
  supabase: ReturnType<typeof getSupabase>,
  sessionId: string,
  verseRef: number,
): Promise<boolean> {
  const deleted = await supabase
    .from("reactions")
    .delete()
    .eq("session_id", sessionId)
    .eq("verse_ref", verseRef);
  return !deleted.error;
}
