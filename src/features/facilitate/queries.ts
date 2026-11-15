import { useQuery } from "@tanstack/react-query";

import { useAuthSession } from "../auth/use-auth-session";
import { readFacilitationSummary } from "./api";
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
