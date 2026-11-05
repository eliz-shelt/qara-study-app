import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuthSession } from "../auth/use-auth-session";
import {
  changeStudyRole,
  createStudy,
  fetchOwnBirthdate,
  fetchSharedInviteCode,
  fetchStudyMembership,
  joinStudy,
  listStudyMembers,
  listStudyMemberships,
  listStudyRemovals,
  previewInvite,
} from "./api";
import type {
  CreateStudyFormInput,
  CreateStudyResult,
} from "./model/create-study";
import type { JoinStudyInput, JoinStudyResult } from "./model/join-study";
import { StudiesRequestError } from "./model/studies-error";
import { STUDIES_MESSAGES } from "./model/study-membership";
import { ROLE_MESSAGES } from "./model/study-roles";
import type { RoleChange, RoleChangeResult } from "./model/study-roles";

/**
 * Create action exposed to the screen.
 */
export type UseCreateStudy = {
  /** True while a create request is in flight. */
  readonly isSubmitting: boolean;
  /** Validates and creates the study. */
  readonly submit: (input: CreateStudyFormInput) => Promise<CreateStudyResult>;
};

/**
 * Query key for the signed-in user's memberships. The user id keeps one
 * person's cache from being read as another's.
 */
export function studyMembershipsQueryKey(
  userId: string,
): readonly ["study-memberships", string] {
  return ["study-memberships", userId];
}

/**
 * Query key for one study home.
 */
export function studyMembershipQueryKey(
  userId: string,
  studyId: string,
): readonly ["study-membership", string, string] {
  return ["study-membership", userId, studyId];
}

/**
 * Query key for the signed-in user's birthdate.
 */
export function ownBirthdateQueryKey(
  userId: string,
): readonly ["own-birthdate", string] {
  return ["own-birthdate", userId];
}

/**
 * Memberships of the signed-in user. Disabled until the session user id exists.
 */
export function useStudyMemberships() {
  const userId = useSignedInUserId();
  return useQuery({
    queryKey: userId
      ? studyMembershipsQueryKey(userId)
      : ["study-memberships", "signed-out"],
    enabled: userId !== null,
    queryFn: () => {
      if (userId === null) {
        throw new StudiesRequestError(STUDIES_MESSAGES.couldNotLoad);
      }
      return listStudyMemberships(userId);
    },
  });
}

/**
 * One study and the signed-in user's role. Disabled until the session user id exists.
 */
export function useStudyMembership(studyId: string) {
  const userId = useSignedInUserId();
  return useQuery({
    queryKey: userId
      ? studyMembershipQueryKey(userId, studyId)
      : ["study-membership", "signed-out", studyId],
    enabled: userId !== null,
    queryFn: () => {
      if (userId === null) {
        throw new StudiesRequestError(STUDIES_MESSAGES.couldNotLoadStudy);
      }
      return fetchStudyMembership(studyId, userId);
    },
  });
}

/**
 * Birthdate of the signed-in user. Disabled until the session user id exists.
 */
export function useOwnBirthdate() {
  const userId = useSignedInUserId();
  return useQuery({
    queryKey: userId
      ? ownBirthdateQueryKey(userId)
      : ["own-birthdate", "signed-out"],
    enabled: userId !== null,
    queryFn: () => {
      if (userId === null) {
        throw new StudiesRequestError(STUDIES_MESSAGES.couldNotCheckAge);
      }
      return fetchOwnBirthdate(userId);
    },
  });
}

/**
 * Query key for one study's shared invite. The user id keeps one person's
 * cache from being read as another's.
 */
export function sharedInviteQueryKey(
  userId: string,
  studyId: string,
): readonly ["shared-invite", string, string] {
  return ["shared-invite", userId, studyId];
}

/**
 * Query key for an invite preview. The code is public, so the key has no user id.
 */
export function invitePreviewQueryKey(
  code: string,
): readonly ["invite-preview", string] {
  return ["invite-preview", code];
}

/**
 * Shared invite code. Disabled unless the caller is a leader of this study.
 */
export function useSharedInvite(studyId: string, enabled: boolean) {
  const userId = useSignedInUserId();
  return useQuery({
    queryKey: userId
      ? sharedInviteQueryKey(userId, studyId)
      : ["shared-invite", "signed-out", studyId],
    enabled: enabled && userId !== null,
    queryFn: () => {
      if (userId === null) {
        throw new StudiesRequestError(STUDIES_MESSAGES.couldNotLoadInvite);
      }
      return fetchSharedInviteCode(studyId);
    },
  });
}

/**
 * Study name and contract for an invite code. Works signed in or out.
 */
export function useInvitePreview(code: string) {
  return useQuery({
    queryKey: invitePreviewQueryKey(code),
    queryFn: () => previewInvite(code),
  });
}

/**
 * Join action exposed to the screen.
 */
export type UseJoinStudy = {
  /** True while a join request is in flight. */
  readonly isSubmitting: boolean;
  /** Joins the study for a code and returns where to go next. */
  readonly submit: (input: JoinStudyInput) => Promise<JoinStudyResult>;
};

/**
 * Joins a study and refreshes that user's membership list and study home.
 */
export function useJoinStudy(): UseJoinStudy {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: joinStudy,
    onSuccess: (result) => {
      if (!result.ok) {
        return;
      }
      // Match every membership key. This client holds one user, and the
      // session id may not be ready in this hook yet.
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ["study-memberships"] }),
        queryClient.invalidateQueries({ queryKey: ["study-membership"] }),
      ]);
    },
  });

  return {
    isSubmitting: mutation.isPending,
    submit: (input) => mutation.mutateAsync(input),
  };
}

/**
 * Creates a study and refreshes that user's membership list.
 */
export function useCreateStudy(): UseCreateStudy {
  const queryClient = useQueryClient();
  const userId = useSignedInUserId();
  const mutation = useMutation({
    mutationFn: createStudy,
    onSuccess: (result) => {
      if (!result.ok || userId === null) {
        return;
      }
      return queryClient.invalidateQueries({
        queryKey: studyMembershipsQueryKey(userId),
      });
    },
  });

  return {
    isSubmitting: mutation.isPending,
    submit: (input) => mutation.mutateAsync(input),
  };
}

/**
 * Query key for one study's member list.
 */
export function studyMembersQueryKey(
  userId: string,
  studyId: string,
): readonly ["study-members", string, string] {
  return ["study-members", userId, studyId];
}

/**
 * Query key for one study's removed list.
 */
export function studyRemovalsQueryKey(
  userId: string,
  studyId: string,
): readonly ["study-removals", string, string] {
  return ["study-removals", userId, studyId];
}

/**
 * Everyone in a study. Disabled until the session user id exists.
 */
export function useStudyMembers(studyId: string) {
  const userId = useSignedInUserId();
  return useQuery({
    queryKey: userId
      ? studyMembersQueryKey(userId, studyId)
      : ["study-members", "signed-out", studyId],
    enabled: userId !== null,
    queryFn: () => {
      if (userId === null) {
        throw new StudiesRequestError(ROLE_MESSAGES.couldNotLoadMembers);
      }
      return listStudyMembers(studyId, userId);
    },
  });
}

/**
 * People removed from a study. Disabled unless the caller is a leader.
 */
export function useStudyRemovals(studyId: string, enabled: boolean) {
  const userId = useSignedInUserId();
  return useQuery({
    queryKey: userId
      ? studyRemovalsQueryKey(userId, studyId)
      : ["study-removals", "signed-out", studyId],
    enabled: enabled && userId !== null,
    queryFn: () => {
      if (userId === null) {
        throw new StudiesRequestError(ROLE_MESSAGES.couldNotLoadRemovals);
      }
      return listStudyRemovals(studyId);
    },
  });
}

/**
 * Role-change action exposed to the screen.
 */
export type UseChangeStudyRole = {
  /** True while a change is in flight. */
  readonly isSubmitting: boolean;
  /** Applies one change and returns whether it worked. */
  readonly submit: (change: RoleChange) => Promise<RoleChangeResult>;
};

/**
 * Changes a role or membership, then refreshes every study query that the
 * change can affect: lists, roles, removals, and the rotated invite.
 */
export function useChangeStudyRole(): UseChangeStudyRole {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: changeStudyRole,
    onSuccess: (result) => {
      if (!result.ok) {
        return;
      }
      return Promise.all(
        [
          "study-memberships",
          "study-membership",
          "study-members",
          "study-removals",
          "shared-invite",
        ].map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
      );
    },
  });

  return {
    isSubmitting: mutation.isPending,
    submit: (change) => mutation.mutateAsync(change),
  };
}

/**
 * User id of the signed-in session, or null while Auth is still starting
 * or there is no session.
 */
function useSignedInUserId(): string | null {
  const auth = useAuthSession();
  if (auth.status === "loading") {
    return null;
  }
  return auth.userId;
}
