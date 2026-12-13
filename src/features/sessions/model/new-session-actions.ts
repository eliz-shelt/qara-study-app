import { DRAFT_SESSION_MESSAGES } from "./draft-session";
import type { SaveDraftResult } from "./draft-session";

/**
 * Whether the new-session form stores a draft or publishes it.
 */
export type SessionCreateMode = "draft" | "publish";

/**
 * A draft that was saved, then failed to publish.
 * The row is complete, so the form can publish it without saving again.
 */
export type PublishAfterSaveFailure = {
  readonly ok: false;
  readonly publishFailed: true;
  /** Draft that exists and can be published. */
  readonly sessionId: string;
  /** Why publishing failed. */
  readonly message: string;
};

/**
 * Result of creating a session from the new-session form.
 */
export type CreateSessionResult = SaveDraftResult | PublishAfterSaveFailure;

/**
 * What the new-session buttons are waiting on.
 */
export type NewSessionFormState = {
  /** The action in flight, or null when the form is idle. */
  readonly pending: SessionCreateMode | null;
  /** Draft row, once a save has created it. */
  readonly sessionId: string | null;
  /** True when the row exists but a passage or resource did not finish. */
  readonly incomplete: boolean;
};

/**
 * What a button press does.
 * `create` saves the form. `leave` opens the study because the draft is already stored.
 * `publish-saved` publishes that draft. `blocked` ignores the press.
 */
export type NewSessionPress = "create" | "leave" | "publish-saved" | "blocked";

/**
 * Labels for the two actions at the bottom of the new-session form.
 */
export type NewSessionButtonLabels = {
  /** Save-as-draft label, including the busy state. */
  readonly save: string;
  /** Publish label, including the busy state. */
  readonly publish: string;
};

/**
 * True when the draft was saved and publishing did not finish.
 *
 * @param result - The create attempt.
 * @returns Whether the form should retry publish on the saved draft.
 */
export function isPublishAfterSaveFailure(
  result: CreateSessionResult,
): result is PublishAfterSaveFailure {
  return !result.ok && "publishFailed" in result && result.publishFailed;
}

/**
 * The sentence shown when the draft exists and publishing did not finish.
 *
 * @param message - Why publishing failed.
 * @returns The form message.
 */
export function savedDraftPublishMessage(message: string): string {
  return `${DRAFT_SESSION_MESSAGES.draftSaved} ${message}`;
}

/**
 * Labels for Save as draft and Publish session.
 * The busy label belongs to the action in flight. The other label stays at rest.
 *
 * @param pending - The action in flight, or null.
 * @returns The two button labels.
 */
export function newSessionButtonLabels(
  pending: SessionCreateMode | null,
): NewSessionButtonLabels {
  return {
    save: pending === "draft" ? "Saving draft…" : "Save as draft",
    publish: pending === "publish" ? "Publishing…" : "Publish session",
  };
}

/**
 * What Save as draft does for this form state.
 * A finished draft leaves for the study. An unfinished save stays put.
 *
 * @param state - Whether a save is in flight and whether a row exists.
 * @returns The press result.
 */
export function newSessionSavePress(
  state: NewSessionFormState,
): NewSessionPress {
  if (state.pending !== null || state.incomplete) {
    return "blocked";
  }
  if (state.sessionId !== null) {
    return "leave";
  }
  return "create";
}

/**
 * What Publish session does for this form state.
 * A finished draft is published as it stands. A new form is saved and published.
 *
 * @param state - Whether a save is in flight and whether a row exists.
 * @returns The press result.
 */
export function newSessionPublishPress(
  state: NewSessionFormState,
): NewSessionPress {
  if (state.pending !== null || state.incomplete) {
    return "blocked";
  }
  if (state.sessionId !== null) {
    return "publish-saved";
  }
  return "create";
}
