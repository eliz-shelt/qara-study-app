import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuthSession } from "../auth/use-auth-session";
import { fetchAccountProfile, saveDisplayName } from "./api";
import { PROFILE_MESSAGES, ProfileRequestError } from "./model/edit-profile";
import type { AccountProfile } from "./model/edit-profile";

/**
 * Query key for the signed-in person's profile. The user id keeps one
 * person's cache from being read as another's.
 *
 * @param userId - Signed-in user id.
 */
export function accountProfileQueryKey(
  userId: string,
): readonly ["account-profile", string] {
  return ["account-profile", userId];
}

/**
 * Email and display name for the signed-in person.
 * Disabled until the session user id exists.
 */
export function useAccountProfile() {
  const userId = useSignedInUserId();
  return useQuery({
    queryKey: userId
      ? accountProfileQueryKey(userId)
      : ["account-profile", "signed-out"],
    enabled: userId !== null,
    queryFn: () => {
      if (userId === null) {
        throw new ProfileRequestError(PROFILE_MESSAGES.couldNotLoad);
      }
      return fetchAccountProfile();
    },
  });
}

/**
 * Save action exposed to the profile screen.
 */
export type UseSaveDisplayName = {
  /** True while a save is in flight. */
  readonly isSubmitting: boolean;
  /** Validates and writes the display name. */
  readonly submit: (
    currentDisplayName: string,
    displayName: string,
  ) => ReturnType<typeof saveDisplayName>;
};

/**
 * Saves the display name, then refreshes the profile cache.
 */
export function useSaveDisplayName(): UseSaveDisplayName {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (input: { currentDisplayName: string; displayName: string }) =>
      saveDisplayName(input.currentDisplayName, input.displayName),
    onSuccess: (result) => {
      if (!result.ok) {
        return;
      }
      queryClient.setQueriesData<AccountProfile>(
        { queryKey: ["account-profile"] },
        (current) =>
          current ? { ...current, displayName: result.displayName } : current,
      );
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ["account-profile"] }),
        queryClient.invalidateQueries({ queryKey: ["study-members"] }),
      ]);
    },
  });

  return {
    isSubmitting: mutation.isPending,
    submit: (currentDisplayName, displayName) =>
      mutation.mutateAsync({ currentDisplayName, displayName }),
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
