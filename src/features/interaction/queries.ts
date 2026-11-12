import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuthSession } from "../auth/use-auth-session";
import {
  createReply,
  createSessionComment,
  deleteReply,
  deleteSessionComment,
  listSessionDiscussion,
} from "./api";
import { CommentsRequestError } from "./model/comments-error";
import { COMMENT_MESSAGES } from "./model/session-comments";
import type { PostCommentResult } from "./model/session-comments";
import { REPLY_MESSAGES } from "./model/session-replies";
import type { ReplyResult } from "./model/session-replies";
import type { TextAnchor } from "./model/text-anchor";

/**
 * Query key for one session's comments and replies. The user id keeps one
 * person's cache from being read as another's.
 *
 * @param userId - Signed-in user.
 * @param sessionId - Session whose discussion is cached.
 * @returns The TanStack query key.
 */
export function sessionDiscussionQueryKey(
  userId: string,
  sessionId: string,
): readonly ["session-discussion", string, string] {
  return ["session-discussion", userId, sessionId];
}

/**
 * Public comments and replies on one published session.
 *
 * @param sessionId - Session being read.
 * @param enabled - False on a draft, where comments cannot be read.
 * @returns The query for that session's discussion.
 */
export function useSessionDiscussion(sessionId: string, enabled: boolean) {
  const userId = useSignedInUserId();
  return useQuery({
    queryKey: userId
      ? sessionDiscussionQueryKey(userId, sessionId)
      : ["session-discussion", "signed-out", sessionId],
    enabled: enabled && userId !== null,
    queryFn: () => {
      if (userId === null) {
        throw new CommentsRequestError(COMMENT_MESSAGES.couldNotLoad);
      }
      return listSessionDiscussion(sessionId);
    },
  });
}

/**
 * Post action for the reader.
 */
export type UseCreateSessionComment = {
  /** True while a post is in flight. */
  readonly isPosting: boolean;
  /** Saves a comment and refreshes the list when it succeeds. */
  readonly post: (
    anchor: TextAnchor,
    body: string,
  ) => Promise<PostCommentResult>;
};

/**
 * Posts a comment and refreshes this session's comment list.
 *
 * @param sessionId - Session that will own the comment.
 * @returns The post action.
 */
export function useCreateSessionComment(
  sessionId: string,
): UseCreateSessionComment {
  const queryClient = useQueryClient();
  const userId = useSignedInUserId();
  const mutation = useMutation({
    mutationFn: (input: { anchor: TextAnchor; body: string }) => {
      if (userId === null) {
        return Promise.resolve({
          ok: false as const,
          message: COMMENT_MESSAGES.couldNotPost,
        });
      }
      return createSessionComment(sessionId, userId, input.anchor, input.body);
    },
    onSuccess: (result) => {
      if (!result.ok || userId === null) {
        return undefined;
      }
      return queryClient.invalidateQueries({
        queryKey: sessionDiscussionQueryKey(userId, sessionId),
      });
    },
  });

  return {
    isPosting: mutation.isPending,
    post: (anchor, body) => mutation.mutateAsync({ anchor, body }),
  };
}

/**
 * User id of the signed-in session, or null while Auth is still starting
 * or there is no session.
 *
 * @returns The user id, or null.
 */
function useSignedInUserId(): string | null {
  const auth = useAuthSession();
  if (auth.status === "loading") {
    return null;
  }
  return auth.userId;
}

/**
 * Reply, delete-comment, and delete-reply actions for the reader.
 */
export type UseReplyMutations = {
  /** True while a reply or delete is in flight. */
  readonly isSaving: boolean;
  /** Saves a reply and refreshes the thread when it succeeds. */
  readonly reply: (
    postId: string,
    parentReplyId: string | null,
    body: string,
  ) => Promise<ReplyResult>;
  /** Deletes a comment and refreshes the thread when it succeeds. */
  readonly deleteComment: (postId: string) => Promise<ReplyResult>;
  /** Deletes a reply and refreshes the thread when it succeeds. */
  readonly deleteReply: (replyId: string) => Promise<ReplyResult>;
};

/**
 * One reply write. The three actions share a mutation so only one runs.
 */
type ReplyMutationInput =
  | {
      readonly kind: "reply";
      readonly postId: string;
      readonly parentReplyId: string | null;
      readonly body: string;
    }
  | { readonly kind: "delete-comment"; readonly postId: string }
  | { readonly kind: "delete-reply"; readonly replyId: string };

/**
 * Posts and deletes replies, and deletes comments, then refreshes the thread.
 *
 * @param sessionId - Session whose discussion to refresh.
 * @returns The reply actions.
 */
export function useReplyMutations(sessionId: string): UseReplyMutations {
  const queryClient = useQueryClient();
  const userId = useSignedInUserId();
  const mutation = useMutation({
    mutationFn: (input: ReplyMutationInput) => {
      if (userId === null) {
        return Promise.resolve({
          ok: false as const,
          message:
            input.kind === "reply"
              ? REPLY_MESSAGES.couldNotPost
              : REPLY_MESSAGES.couldNotDelete,
        });
      }
      if (input.kind === "reply") {
        return createReply(
          input.postId,
          input.parentReplyId,
          userId,
          input.body,
        );
      }
      if (input.kind === "delete-comment") {
        return deleteSessionComment(input.postId);
      }
      return deleteReply(input.replyId);
    },
    onSuccess: (result) => {
      if (!result.ok || userId === null) {
        return undefined;
      }
      return queryClient.invalidateQueries({
        queryKey: sessionDiscussionQueryKey(userId, sessionId),
      });
    },
  });

  return {
    isSaving: mutation.isPending,
    reply: (postId, parentReplyId, body) =>
      mutation.mutateAsync({ kind: "reply", postId, parentReplyId, body }),
    deleteComment: (postId) =>
      mutation.mutateAsync({ kind: "delete-comment", postId }),
    deleteReply: (replyId) =>
      mutation.mutateAsync({ kind: "delete-reply", replyId }),
  };
}
