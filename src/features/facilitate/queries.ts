import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuthSession } from "../auth/use-auth-session";
import {
  readFacilitationSummary,
  readSharedDiscussionPlan,
  requestDiscussionPlan,
  saveSharedDiscussionPlan,
} from "./api";
import { DISCUSSION_PLAN_MESSAGES } from "./model/discussion-plan";
import type { DiscussionPlanResult } from "./model/discussion-plan";
import { FacilitationRequestError } from "./model/facilitation-error";
import { FACILITATION_MESSAGES } from "./model/facilitation-summary";

/**
 * Query key for one session's facilitation summary. The user id keeps one
 * person's cache from being read as another's.
 *
 * @param userId - Signed-in user.
 * @param sessionId - Session whose summary is cached.
 * @returns The TanStack query key.
 */
export function facilitationSummaryQueryKey(
  userId: string,
  sessionId: string,
): readonly ["facilitation-summary", string, string] {
  return ["facilitation-summary", userId, sessionId];
}

/**
 * The leaders-only summary. Disabled until the screen knows the caller leads
 * the study, so a member never calls the function from this screen.
 *
 * @param sessionId - Session to review.
 * @param enabled - True only for a leader.
 * @returns The query for that summary.
 */
export function useFacilitationSummary(sessionId: string, enabled: boolean) {
  const userId = useSignedInUserId();
  return useQuery({
    queryKey: userId
      ? facilitationSummaryQueryKey(userId, sessionId)
      : ["facilitation-summary", "signed-out", sessionId],
    enabled: enabled && userId !== null,
    queryFn: () => {
      if (userId === null) {
        throw new FacilitationRequestError(FACILITATION_MESSAGES.couldNotLoad);
      }
      return readFacilitationSummary(sessionId);
    },
  });
}

/**
 * Query key for the draft shared by a study's leaders. The user id keeps one
 * person's cache from being read as another's.
 *
 * @param userId - Signed-in leader.
 * @param sessionId - Session whose draft is cached.
 * @returns The TanStack query key.
 */
export function discussionPlanQueryKey(
  userId: string,
  sessionId: string,
): readonly ["discussion-plan-draft", string, string] {
  return ["discussion-plan-draft", userId, sessionId];
}

/**
 * The draft saved for this study's leaders, and a request that replaces it
 * only when a leader asks. Opening the screen does not call the model.
 *
 * @param studyId - Study that owns the session.
 * @param sessionId - Published session on the facilitate screen.
 * @returns The saved draft and the generate action.
 */
export function useDiscussionPlan(studyId: string, sessionId: string) {
  const userId = useSignedInUserId();
  const queryClient = useQueryClient();
  const queryKey = userId
    ? discussionPlanQueryKey(userId, sessionId)
    : (["discussion-plan-draft", "signed-out", sessionId] as const);

  const stored = useQuery({
    queryKey,
    enabled: userId !== null,
    queryFn: () => {
      if (userId === null) {
        return Promise.resolve(null);
      }
      return readSharedDiscussionPlan(studyId, sessionId);
    },
  });

  const generate = useMutation({
    mutationFn: async (
      showPrinciples: boolean,
    ): Promise<DiscussionPlanAttempt> => {
      if (userId === null) {
        return {
          result: {
            ok: false,
            message: DISCUSSION_PLAN_MESSAGES.unavailable,
          },
          saved: false,
        };
      }
      const result = await requestDiscussionPlan(sessionId, showPrinciples);
      if (!result.ok) {
        return { result, saved: false };
      }
      const saved = await saveSharedDiscussionPlan(
        studyId,
        sessionId,
        result.draft,
      );
      return { result, saved };
    },
    onSuccess: (attempt) => {
      if (userId !== null && attempt.result.ok) {
        queryClient.setQueryData(
          discussionPlanQueryKey(userId, sessionId),
          attempt.result.draft,
        );
      }
    },
  });

  const generated =
    generate.data?.result.ok === true ? generate.data.result.draft : null;

  return {
    ready: userId === null || stored.isFetched,
    draft: generated ?? stored.data ?? null,
    loadFailed: stored.isError,
    failure:
      generate.data?.result.ok === false ? generate.data.result.message : null,
    saveFailed: generate.data?.result.ok === true && !generate.data.saved,
    pending: generate.isPending,
    generate: (showPrinciples: boolean): void => {
      generate.mutate(showPrinciples);
    },
  };
}

/**
 * A model response plus whether the study's leaders kept the draft.
 */
type DiscussionPlanAttempt = {
  readonly result: DiscussionPlanResult;
  readonly saved: boolean;
};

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
