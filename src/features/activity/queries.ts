import { useInfiniteQuery } from "@tanstack/react-query";

import { useAuthSession } from "../auth/use-auth-session";
import { useStudyMemberships } from "../studies/queries";
import { listActivityPage } from "./api";
import { ActivityRequestError } from "./model/activity-error";
import { ACTIVITY_MESSAGES } from "./model/activity-feed";
import type {
  ActivityCursor,
  ActivityViewer,
  ActivityWindowId,
} from "./model/activity-feed";

/**
 * Query key for one view of the feed. The user id keeps one person's cache
 * from being read as another's. The study and window start a new list.
 *
 * @param userId - Signed-in user.
 * @param studyId - Selected study, or null for all studies.
 * @param windowId - Selected time frame.
 * @returns The TanStack query key.
 */
export function activityFeedQueryKey(
  userId: string,
  studyId: string | null,
  windowId: ActivityWindowId,
): readonly ["activity", string, string | null, ActivityWindowId] {
  return ["activity", userId, studyId, windowId];
}

/**
 * Pages of comments and questions for the signed-in person.
 * Disabled until the session and the membership list are ready.
 *
 * @param studyId - Selected study, or null for all studies.
 * @param windowId - Selected time frame.
 * @returns The infinite query for that view of the feed.
 */
export function useActivityFeed(
  studyId: string | null,
  windowId: ActivityWindowId,
) {
  const userId = useSignedInUserId();
  const memberships = useStudyMemberships();
  const viewer: ActivityViewer | null =
    userId === null || !memberships.data
      ? null
      : {
          userId,
          memberships: memberships.data.map((membership) => ({
            studyId: membership.id,
            role: membership.role,
          })),
        };

  return useInfiniteQuery({
    queryKey: userId
      ? activityFeedQueryKey(userId, studyId, windowId)
      : ["activity", "signed-out", studyId, windowId],
    enabled: viewer !== null,
    initialPageParam: null as ActivityCursor | null,
    queryFn: ({ pageParam }) => {
      if (viewer === null) {
        throw new ActivityRequestError(ACTIVITY_MESSAGES.couldNotLoad);
      }
      return listActivityPage({
        viewer,
        studyId,
        windowId,
        cursor: pageParam,
        now: new Date(),
      });
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor,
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
