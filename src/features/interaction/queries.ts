import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuthSession } from "../auth/use-auth-session";
import { createSessionComment, listSessionComments } from "./api";
import { CommentsRequestError } from "./model/comments-error";
import { COMMENT_MESSAGES } from "./model/session-comments";
import type { PostCommentResult } from "./model/session-comments";
import type { TextAnchor } from "./model/text-anchor";

/**
 * Query key for one session's comments. The user id keeps one person's cache
 * from being read as another's.
 *
 * @param userId - Signed-in user.
 * @param sessionId - Session whose comments are cached.
 * @returns The TanStack query key.
 */
export function sessionCommentsQueryKey(
  userId: string,
  sessionId: string,
): readonly ["session-comments", string, string] {
  return ["session-comments", userId, sessionId];
}

/**
 * Public comments on one published session.
 *
 * @param sessionId - Session being read.
 * @param enabled - False on a draft, where comments cannot be read.
 * @returns The query for that session's comments.
 */
export function useSessionComments(sessionId: string, enabled: boolean) {
  const userId = useSignedInUserId();
  return useQuery({
    queryKey: userId
      ? sessionCommentsQueryKey(userId, sessionId)
      : ["session-comments", "signed-out", sessionId],
    enabled: enabled && userId !== null,
    queryFn: () => {
      if (userId === null) {
        throw new CommentsRequestError(COMMENT_MESSAGES.couldNotLoad);
      }
      return listSessionComments(sessionId);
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
        queryKey: sessionCommentsQueryKey(userId, sessionId),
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
