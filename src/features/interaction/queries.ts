import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuthSession } from "../auth/use-auth-session";
import {
  createReply,
  createSessionComment,
  createSessionQuestion,
  deleteReply,
  deleteSessionComment,
  listSessionDiscussion,
  listSessionReactions,
  makeQuestionPublic,
  saveVerseReactions,
} from "./api";
import { CommentsRequestError } from "./model/comments-error";
import { COMMENT_MESSAGES } from "./model/session-comments";
import type { PostCommentResult } from "./model/session-comments";
import { QUESTION_MESSAGES } from "./model/session-questions";
import type { QuestionWriteResult } from "./model/session-questions";
import { REPLY_MESSAGES } from "./model/session-replies";
import type { ReplyResult } from "./model/session-replies";
import type { TextAnchor } from "./model/text-anchor";
import type { VoiceRecording } from "./model/voice-memo";
import {
  REACTION_MESSAGES,
  ReactionsRequestError,
} from "./model/verse-reactions";
import type {
  ReactionWriteResult,
  VerseReactionWrite,
} from "./model/verse-reactions";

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
 * Comments, questions, and replies on one published session.
 *
 * @param sessionId - Session being read.
 * @param enabled - False on a draft, where the discussion cannot be read.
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
    recording: VoiceRecording | null,
  ) => Promise<PostCommentResult>;
};

/**
 * Posts a comment and refreshes this session's comment list.
 *
 * @param studyId - Study that owns the session.
 * @param sessionId - Session that will own the comment.
 * @returns The post action.
 */
export function useCreateSessionComment(
  studyId: string,
  sessionId: string,
): UseCreateSessionComment {
  const queryClient = useQueryClient();
  const userId = useSignedInUserId();
  const mutation = useMutation({
    mutationFn: (input: {
      anchor: TextAnchor;
      body: string;
      recording: VoiceRecording | null;
    }) => {
      if (userId === null) {
        return Promise.resolve({
          ok: false as const,
          message: COMMENT_MESSAGES.couldNotPost,
        });
      }
      return createSessionComment(
        studyId,
        sessionId,
        userId,
        input.anchor,
        input.body,
        input.recording,
      );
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
    post: (anchor, body, recording) =>
      mutation.mutateAsync({ anchor, body, recording }),
  };
}

/**
 * Question post action for the reader.
 */
export type UseCreateSessionQuestion = {
  /** True while a post is in flight. */
  readonly isPosting: boolean;
  /** Saves a question and refreshes the list when it succeeds. */
  readonly post: (
    anchor: TextAnchor,
    body: string,
    isPublic: boolean,
    recording: VoiceRecording | null,
  ) => Promise<PostCommentResult>;
};

/**
 * Posts a question and refreshes this session's discussion.
 *
 * @param studyId - Study that owns the session.
 * @param sessionId - Session that will own the question.
 * @returns The post action.
 */
export function useCreateSessionQuestion(
  studyId: string,
  sessionId: string,
): UseCreateSessionQuestion {
  const queryClient = useQueryClient();
  const userId = useSignedInUserId();
  const mutation = useMutation({
    mutationFn: (input: {
      anchor: TextAnchor;
      body: string;
      isPublic: boolean;
      recording: VoiceRecording | null;
    }) => {
      if (userId === null) {
        return Promise.resolve({
          ok: false as const,
          message: QUESTION_MESSAGES.couldNotPost,
        });
      }
      return createSessionQuestion(
        studyId,
        sessionId,
        userId,
        input.anchor,
        input.body,
        input.isPublic,
        input.recording,
      );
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
    post: (anchor, body, isPublic, recording) =>
      mutation.mutateAsync({ anchor, body, isPublic, recording }),
  };
}

/**
 * Visibility action for a private question.
 */
export type UseMakeQuestionPublic = {
  /** True while the change is in flight. */
  readonly isPublishing: boolean;
  /** Makes a question public and refreshes the list when it succeeds. */
  readonly makePublic: (postId: string) => Promise<QuestionWriteResult>;
};

/**
 * Makes a private question public and refreshes this session's discussion.
 *
 * @param sessionId - Session whose discussion to refresh.
 * @returns The visibility action.
 */
export function useMakeQuestionPublic(
  sessionId: string,
): UseMakeQuestionPublic {
  const queryClient = useQueryClient();
  const userId = useSignedInUserId();
  const mutation = useMutation({
    mutationFn: (postId: string) => {
      if (userId === null) {
        return Promise.resolve({
          ok: false as const,
          message: QUESTION_MESSAGES.couldNotPublish,
        });
      }
      return makeQuestionPublic(postId);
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
    isPublishing: mutation.isPending,
    makePublic: (postId) => mutation.mutateAsync(postId),
  };
}

/**
 * Query key for one session's reaction counts and the caller's own choices.
 *
 * @param userId - Signed-in user.
 * @param sessionId - Session whose reactions are cached.
 * @returns The TanStack query key.
 */
export function sessionReactionsQueryKey(
  userId: string,
  sessionId: string,
): readonly ["session-reactions", string, string] {
  return ["session-reactions", userId, sessionId];
}

/**
 * Reaction counts and the caller's own choices on one published session.
 *
 * @param sessionId - Session being read.
 * @param enabled - False on a draft, where reactions cannot be read.
 * @returns The query for that session's reactions.
 */
export function useSessionReactions(sessionId: string, enabled: boolean) {
  const userId = useSignedInUserId();
  return useQuery({
    queryKey: userId
      ? sessionReactionsQueryKey(userId, sessionId)
      : ["session-reactions", "signed-out", sessionId],
    enabled: enabled && userId !== null,
    queryFn: () => {
      if (userId === null) {
        throw new ReactionsRequestError(REACTION_MESSAGES.couldNotLoad);
      }
      return listSessionReactions(sessionId);
    },
  });
}

/**
 * Save action for verse reactions.
 */
export type UseSaveVerseReactions = {
  /** True while a save is in flight. */
  readonly isSaving: boolean;
  /** Writes each verse, then refreshes counts and the caller's rows. */
  readonly save: (
    writes: readonly VerseReactionWrite[],
  ) => Promise<ReactionWriteResult>;
};

/**
 * Saves verse reactions and refreshes this session's reaction query.
 *
 * @param sessionId - Session that owns the verses.
 * @returns The save action.
 */
export function useSaveVerseReactions(
  sessionId: string,
): UseSaveVerseReactions {
  const queryClient = useQueryClient();
  const userId = useSignedInUserId();
  const mutation = useMutation({
    mutationFn: (writes: readonly VerseReactionWrite[]) => {
      if (userId === null) {
        return Promise.resolve({
          ok: false as const,
          message: REACTION_MESSAGES.couldNotSave,
        });
      }
      return saveVerseReactions(sessionId, userId, writes);
    },
    onSuccess: (result) => {
      if (!result.ok || userId === null) {
        return undefined;
      }
      return queryClient.invalidateQueries({
        queryKey: sessionReactionsQueryKey(userId, sessionId),
      });
    },
  });

  return {
    isSaving: mutation.isPending,
    save: (writes) => mutation.mutateAsync(writes),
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
    recording: VoiceRecording | null,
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
      readonly recording: VoiceRecording | null;
    }
  | { readonly kind: "delete-comment"; readonly postId: string }
  | { readonly kind: "delete-reply"; readonly replyId: string };

/**
 * Posts and deletes replies, and deletes comments, then refreshes the thread.
 *
 * @param studyId - Study that owns the session.
 * @param sessionId - Session whose discussion to refresh.
 * @returns The reply actions.
 */
export function useReplyMutations(
  studyId: string,
  sessionId: string,
): UseReplyMutations {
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
          studyId,
          sessionId,
          input.postId,
          input.parentReplyId,
          userId,
          input.body,
          input.recording,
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
    reply: (postId, parentReplyId, body, recording) =>
      mutation.mutateAsync({
        kind: "reply",
        postId,
        parentReplyId,
        body,
        recording,
      }),
    deleteComment: (postId) =>
      mutation.mutateAsync({ kind: "delete-comment", postId }),
    deleteReply: (replyId) =>
      mutation.mutateAsync({ kind: "delete-reply", replyId }),
  };
}
