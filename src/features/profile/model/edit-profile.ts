/**
 * Messages for the profile screen. Display name rules match decision 003.
 */
export const PROFILE_MESSAGES = {
  displayNameFormat:
    "Display name must be 3 to 30 letters, numbers, underscores, or hyphens.",
  displayNameTaken: "That display name is taken.",
  displayNameCheckFailed: "Could not check that display name. Try again.",
  couldNotLoad: "Could not load your profile. Try again.",
  couldNotSave: "Could not save your display name. Try again.",
  saved: "Saved.",
  emailLabel: "Email",
  displayNameLabel: "Display name",
  displayNameHint: "This is the name people in your studies see.",
  save: "Save",
  saving: "Saving…",
} as const;

/**
 * Display names are 3 to 30 ASCII letters, digits, underscores, or hyphens
 * (decision 003). The profiles check uses the same pattern.
 */
const DISPLAY_NAME_PATTERN = /^[A-Za-z0-9_-]{3,30}$/;

/**
 * Postgres unique_violation. Two people can claim one name at the same moment.
 */
const UNIQUE_VIOLATION = "23505";

/**
 * What saving a display name should do.
 */
export type DisplayNamePlan =
  | { readonly action: "invalid"; readonly message: string }
  | { readonly action: "unchanged" }
  | {
      readonly action: "update";
      readonly displayName: string;
      /** False when only the letter case of this person's own name changed. */
      readonly checkAvailability: boolean;
    };

/**
 * Result of saving a display name.
 */
export type SaveDisplayNameResult =
  | { readonly ok: true; readonly displayName: string }
  | {
      readonly ok: false;
      readonly fieldMessage?: string;
      readonly formMessage?: string;
    };

/**
 * Collaborators the save needs. The API layer supplies the Supabase calls.
 */
export type SaveDisplayNameDependencies = {
  /** True when no other profile uses this name, ignoring case. */
  readonly isDisplayNameAvailable: (name: string) => Promise<boolean>;
  /** Writes the name onto the signed-in profile. */
  readonly updateDisplayName: (name: string) => Promise<void>;
};

/**
 * The signed-in person's account fields that the profile screen can show.
 */
export type AccountProfile = {
  /** Auth email. Empty when the account has none. */
  readonly email: string;
  /** Name stored on `profiles`. */
  readonly displayName: string;
};

/**
 * A profile request failed. The message is safe to show on screen.
 */
export class ProfileRequestError extends Error {
  /**
   * Creates the error with a user-facing message.
   *
   * @param message - Sentence shown on the profile screen.
   */
  constructor(message: string) {
    super(message);
    this.name = "ProfileRequestError";
  }
}

/**
 * Decides whether a typed name can be saved, and whether the availability
 * check would mistake this person's current name for someone else's.
 *
 * @param current - Name already stored for this person.
 * @param next - Value from the field, before trimming.
 */
export function planDisplayNameChange(
  current: string,
  next: string,
): DisplayNamePlan {
  const displayName = next.trim();
  if (!DISPLAY_NAME_PATTERN.test(displayName)) {
    return { action: "invalid", message: PROFILE_MESSAGES.displayNameFormat };
  }
  if (displayName === current) {
    return { action: "unchanged" };
  }
  return {
    action: "update",
    displayName,
    checkAvailability: displayName.toLowerCase() !== current.toLowerCase(),
  };
}

/**
 * Validates and saves a display name. An unchanged name does not call the database.
 *
 * @param current - Name already stored for this person.
 * @param next - Value from the field.
 * @param deps - Availability check and the update.
 */
export async function submitDisplayNameChange(
  current: string,
  next: string,
  deps: SaveDisplayNameDependencies,
): Promise<SaveDisplayNameResult> {
  const plan = planDisplayNameChange(current, next);
  if (plan.action === "invalid") {
    return { ok: false, fieldMessage: plan.message };
  }
  if (plan.action === "unchanged") {
    return { ok: true, displayName: current };
  }

  if (plan.checkAvailability) {
    let available: boolean;
    try {
      available = await deps.isDisplayNameAvailable(plan.displayName);
    } catch {
      return {
        ok: false,
        formMessage: PROFILE_MESSAGES.displayNameCheckFailed,
      };
    }
    if (!available) {
      return { ok: false, fieldMessage: PROFILE_MESSAGES.displayNameTaken };
    }
  }

  try {
    await deps.updateDisplayName(plan.displayName);
    return { ok: true, displayName: plan.displayName };
  } catch (error: unknown) {
    if (isUniqueViolation(error)) {
      return { ok: false, fieldMessage: PROFILE_MESSAGES.displayNameTaken };
    }
    if (error instanceof ProfileRequestError) {
      return { ok: false, formMessage: error.message };
    }
    return { ok: false, formMessage: PROFILE_MESSAGES.couldNotSave };
  }
}

/**
 * True when Postgres rejected the write because the name is already used.
 *
 * @param error - Failure from the update.
 */
function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return false;
  }
  return error.code === UNIQUE_VIOLATION;
}
