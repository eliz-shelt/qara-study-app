import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuthSession } from "../auth/use-auth-session";
import {
  addSessionPassage,
  listStudySessions,
  publishSession,
  readSession,
  removeSessionPassage,
  removeSessionResource,
  saveDraftSession,
  saveSessionResource,
  updateSessionDetails,
} from "./api";
import type {
  DraftSessionFormInput,
  ResourceFormInput,
  SaveDraftResult,
  SessionDetailsInput,
} from "./model/draft-session";
import { SESSION_READER_MESSAGES } from "./model/session-reader";
import type { SessionEditResult } from "./model/session-reader";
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
 * Query key for one session. The user id keeps one person's cache
 * from being read as another's.
 *
 * @param userId - Signed-in user.
 * @param studyId - Study named in the route.
 * @param sessionId - Session being read.
 * @returns The TanStack query key.
 */
export function sessionQueryKey(
  userId: string,
  studyId: string,
  sessionId: string,
): readonly ["session", string, string, string] {
  return ["session", userId, studyId, sessionId];
}

/**
 * One session, its verses, footnotes, and resources.
 *
 * @param studyId - Study named in the route.
 * @param sessionId - Session to read.
 * @returns The query for that session.
 */
export function useSession(studyId: string, sessionId: string) {
  const userId = useSignedInUserId();
  return useQuery({
    queryKey: userId
      ? sessionQueryKey(userId, studyId, sessionId)
      : ["session", "signed-out", studyId, sessionId],
    enabled: userId !== null,
    queryFn: () => {
      if (userId === null) {
        throw new SessionsRequestError(SESSION_READER_MESSAGES.couldNotLoad);
      }
      return readSession(studyId, sessionId);
    },
  });
}

/**
 * Publish, passage, and resource actions for a leader on one session.
 */
export type PublishedSessionEdits = {
  /** True while publish is in flight. */
  readonly isPublishing: boolean;
  /** True while a passage or resource write is in flight. */
  readonly isSaving: boolean;
  /** True while the draft title or meeting time is saving. */
  readonly isSavingDetails: boolean;
  /** Publishes the draft. */
  readonly publish: () => Promise<SessionEditResult>;
  /** Saves the title and meeting time of a draft. */
  readonly saveDetails: (
    input: SessionDetailsInput,
  ) => Promise<SessionEditResult>;
  /** Adds a passage citation. */
  readonly addPassage: (citation: string) => Promise<SessionEditResult>;
  /** Removes a passage. */
  readonly removePassage: (passageId: string) => Promise<SessionEditResult>;
  /** Inserts a resource, or updates one. */
  readonly saveResource: (
    resourceId: string | null,
    input: ResourceFormInput,
  ) => Promise<SessionEditResult>;
  /** Removes a resource. */
  readonly removeResource: (resourceId: string) => Promise<SessionEditResult>;
};

/**
 * Leader edits for one session. A successful write refreshes the reader
 * and the study home list.
 *
 * @param studyId - Study named in the route.
 * @param sessionId - Session being edited.
 * @returns Publish and edit actions.
 */
export function usePublishedSessionEdits(
  studyId: string,
  sessionId: string,
): PublishedSessionEdits {
  const queryClient = useQueryClient();
  const userId = useSignedInUserId();

  /** Drops cached copies of this session and its study list. */
  function refresh(): Promise<void> {
    if (userId === null) {
      return Promise.resolve();
    }
    return Promise.all([
      queryClient.invalidateQueries({
        queryKey: sessionQueryKey(userId, studyId, sessionId),
      }),
      queryClient.invalidateQueries({
        queryKey: studySessionsQueryKey(userId, studyId),
      }),
    ]).then(() => undefined);
  }

  const details = useMutation({
    mutationFn: (input: SessionDetailsInput) =>
      updateSessionDetails(sessionId, input),
    onSuccess: (result) => {
      if (result.ok) {
        return refresh();
      }
      return undefined;
    },
  });
  const publish = useMutation({
    mutationFn: () => publishSession(sessionId),
    onSuccess: (result) => {
      if (result.ok) {
        return refresh();
      }
      return undefined;
    },
  });
  const addPassage = useMutation({
    mutationFn: (citation: string) => addSessionPassage(sessionId, citation),
    onSuccess: (result) => {
      if (result.ok) {
        return refresh();
      }
      return undefined;
    },
  });
  const removePassage = useMutation({
    mutationFn: (passageId: string) => removeSessionPassage(passageId),
    onSuccess: (result) => {
      if (result.ok) {
        return refresh();
      }
      return undefined;
    },
  });
  const saveResource = useMutation({
    mutationFn: (args: {
      resourceId: string | null;
      input: ResourceFormInput;
    }) => saveSessionResource(sessionId, args.resourceId, args.input),
    onSuccess: (result) => {
      if (result.ok) {
        return refresh();
      }
      return undefined;
    },
  });
  const removeResource = useMutation({
    mutationFn: (resourceId: string) => removeSessionResource(resourceId),
    onSuccess: (result) => {
      if (result.ok) {
        return refresh();
      }
      return undefined;
    },
  });

  return {
    isPublishing: publish.isPending,
    isSavingDetails: details.isPending,
    isSaving:
      addPassage.isPending ||
      removePassage.isPending ||
      saveResource.isPending ||
      removeResource.isPending,
    publish: () => publish.mutateAsync(),
    saveDetails: (input) => details.mutateAsync(input),
    addPassage: (citation) => addPassage.mutateAsync(citation),
    removePassage: (passageId) => removePassage.mutateAsync(passageId),
    saveResource: (resourceId, input) =>
      saveResource.mutateAsync({ resourceId, input }),
    removeResource: (resourceId) => removeResource.mutateAsync(resourceId),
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
