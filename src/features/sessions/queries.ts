import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuthSession } from "../auth/use-auth-session";
import { listStudySessions, saveDraftSession } from "./api";
import type {
  DraftSessionFormInput,
  SaveDraftResult,
} from "./model/draft-session";
import { SessionsRequestError } from "./model/sessions-error";
import { STUDY_SESSION_MESSAGES } from "./model/study-sessions";

/**
 * Save action exposed to the author form.
 */
export type UseSaveDraftSession = {
  /** True while a save is in flight. */
  readonly isSubmitting: boolean;
  /** Validates and saves a draft, then refreshes that study's session list. */
  readonly submit: (
    studyId: string,
    input: DraftSessionFormInput,
  ) => Promise<SaveDraftResult>;
};

/**
 * Query key for one study's sessions. The user id keeps one person's cache
 * from being read as another's.
 *
 * @param userId - Signed-in user.
 * @param studyId - Study whose sessions are cached.
 * @returns The TanStack query key.
 */
export function studySessionsQueryKey(
  userId: string,
  studyId: string,
): readonly ["study-sessions", string, string] {
  return ["study-sessions", userId, studyId];
}

/**
 * Sessions of one study. Disabled until the session user id exists.
 *
 * @param studyId - Study whose sessions to show.
 * @returns The query for that study's sessions.
 */
export function useStudySessions(studyId: string) {
  const userId = useSignedInUserId();
  return useQuery({
    queryKey: userId
      ? studySessionsQueryKey(userId, studyId)
      : ["study-sessions", "signed-out", studyId],
    enabled: userId !== null,
    queryFn: () => {
      if (userId === null) {
        throw new SessionsRequestError(STUDY_SESSION_MESSAGES.couldNotLoad);
      }
      return listStudySessions(studyId);
    },
  });
}

/**
 * Saves a draft and refreshes the study home list when a session row exists.
 *
 * @returns The submit action for the author form.
 */
export function useSaveDraftSession(): UseSaveDraftSession {
  const queryClient = useQueryClient();
  const userId = useSignedInUserId();
  const mutation = useMutation({
    mutationFn: (args: { studyId: string; input: DraftSessionFormInput }) =>
      saveDraftSession(args.studyId, args.input),
    onSuccess: (result, args) => {
      if (userId === null || (!result.ok && result.sessionId === undefined)) {
        return;
      }
      return queryClient.invalidateQueries({
        queryKey: studySessionsQueryKey(userId, args.studyId),
      });
    },
  });

  return {
    isSubmitting: mutation.isPending,
    submit: (studyId, input) => mutation.mutateAsync({ studyId, input }),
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
