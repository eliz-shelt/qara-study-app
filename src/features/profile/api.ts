import { getSupabase } from "../../lib/supabase";
import {
  PROFILE_MESSAGES,
  ProfileRequestError,
  submitDisplayNameChange,
} from "./model/edit-profile";
import type {
  AccountProfile,
  SaveDisplayNameResult,
} from "./model/edit-profile";

/**
 * Loads the signed-in person's email and display name.
 *
 * @returns The account fields the profile screen shows.
 * @throws {ProfileRequestError} When Auth or the profile row cannot be read.
 */
export async function fetchAccountProfile(): Promise<AccountProfile> {
  const supabase = getSupabase();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    throw new ProfileRequestError(PROFILE_MESSAGES.couldNotLoad);
  }

  const profile = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", userData.user.id)
    .maybeSingle();
  if (profile.error || !profile.data) {
    throw new ProfileRequestError(PROFILE_MESSAGES.couldNotLoad);
  }

  return {
    email: userData.user.email ?? "",
    displayName: profile.data.display_name,
  };
}

/**
 * Validates and saves a new display name for the signed-in person.
 *
 * @param currentDisplayName - Name already stored, used to skip a needless write.
 * @param displayName - Value from the field.
 */
export function saveDisplayName(
  currentDisplayName: string,
  displayName: string,
): Promise<SaveDisplayNameResult> {
  return submitDisplayNameChange(currentDisplayName, displayName, {
    isDisplayNameAvailable,
    updateDisplayName,
  });
}

/**
 * Asks Postgres whether the display name is free.
 * Throws when the check cannot be completed.
 *
 * @param name - Candidate display name.
 */
async function isDisplayNameAvailable(name: string): Promise<boolean> {
  const { data, error } = await getSupabase().rpc("is_display_name_available", {
    name,
  });
  if (error || typeof data !== "boolean") {
    throw new ProfileRequestError(PROFILE_MESSAGES.displayNameCheckFailed);
  }
  return data;
}

/**
 * Writes the display name onto the signed-in profile.
 * Throws the PostgREST error so a unique violation can be recognized.
 *
 * @param name - Name that already passed the format check.
 */
async function updateDisplayName(name: string): Promise<void> {
  const supabase = getSupabase();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    throw new ProfileRequestError(PROFILE_MESSAGES.couldNotSave);
  }

  const updated = await supabase
    .from("profiles")
    .update({ display_name: name })
    .eq("id", userData.user.id)
    .select("display_name")
    .maybeSingle();
  if (updated.error) {
    throw updated.error;
  }
  if (!updated.data) {
    throw new ProfileRequestError(PROFILE_MESSAGES.couldNotSave);
  }
}
