import type { SessionStatus } from "../../sessions/model/study-sessions";
import { isStudyLeader } from "../../studies/model/study-membership";
import type { StudyRole } from "../../studies/model/study-membership";

export {
  anonymizeDiscussion,
  DISCUSSION_PLAN_TOKEN_LIMIT,
  discussionDataMessage,
  estimateTokens,
  fitDiscussionEvidence,
  groqChatBody,
  passageTextForPlan,
  textResourcesForPlan,
} from "../../../../supabase/functions/_shared/anonymize-discussion.ts";
export type { DiscussionEvidence } from "../../../../supabase/functions/_shared/anonymize-discussion.ts";
export {
  discussionPlanProviderCode,
  discussionPlanRequestSchema,
  draftAccess,
  groqDraftText,
} from "../../../../supabase/functions/_shared/discussion-plan-request.ts";
export {
  DISCUSSION_PLAN_PROMPT,
  discussionPlanSystemPrompt,
  FOR_EDUCATORS_INCLUDED,
  FOR_EDUCATORS_OMITTED,
} from "../../../../supabase/functions/_shared/read-discussion-plan-prompt.ts";

/**
 * Copy for the draft control on the facilitate screen.
 */
export const DISCUSSION_PLAN_MESSAGES = {
  button: "Draft a discussion plan",
  showPrinciples: "Show Educational Principles",
  working: "Drafting a discussion plan…",
  regenerate: "Regenerate discussion draft",
  regenerating: "Regenerating the discussion draft…",
  download: "Download PDF",
  preparingPdf: "Preparing the PDF…",
  draftLabel: "Draft discussion plan",
  unavailable: "A discussion plan cannot be drafted right now.",
  failed: "The draft could not be written. Try again.",
  pdfFailed: "The draft could not be saved as a PDF.",
  saveFailed: "This draft could not be saved for the study's leaders.",
  couldNotLoad: "The saved discussion plan could not be loaded.",
} as const;

/**
 * The label for the model button. A saved draft is not sent again until
 * the leader asks to regenerate it.
 *
 * @param hasDraft - A draft is already on screen.
 * @param pending - A request is in flight.
 * @returns The button label.
 */
export function discussionPlanActionLabel(
  hasDraft: boolean,
  pending: boolean,
): string {
  if (pending) {
    return hasDraft
      ? DISCUSSION_PLAN_MESSAGES.regenerating
      : DISCUSSION_PLAN_MESSAGES.working;
  }
  return hasDraft
    ? DISCUSSION_PLAN_MESSAGES.regenerate
    : DISCUSSION_PLAN_MESSAGES.button;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * The first save inserts the file. A later save replaces it.
 * Storage can replace a file only when the leader can already read it,
 * and that read is allowed only after the draft row exists.
 *
 * @param hasSavedRow - A discussion plan row is already stored for this session.
 * @returns Whether the upload should overwrite the existing file.
 */
export function discussionPlanReplacesFile(hasSavedRow: boolean): boolean {
  return hasSavedRow;
}

/**
 * Storage object name for the one draft a session's leaders share.
 * Ids are lowercased so the path matches the database helper.
 *
 * @param studyId - Study that owns the session.
 * @param sessionId - Published session.
 * @returns `{studyId}/{sessionId}.md`, or null when an id is not a UUID.
 */
export function discussionPlanObjectPath(
  studyId: string,
  sessionId: string,
): string | null {
  const study = normalizeUuid(studyId);
  const session = normalizeUuid(sessionId);
  if (study === null || session === null) {
    return null;
  }
  return `${study}/${session}.md`;
}

/**
 * Object name to download from a saved row. The row names the file, so this
 * does not require the route's study id to match. The file must still belong
 * to this session.
 *
 * @param storagePath - `storage_path` from the row.
 * @param sessionId - Published session being opened.
 * @returns The lowercase object name, or null when the name is not this session's file.
 */
export function discussionPlanStoredPath(
  storagePath: string,
  sessionId: string,
): string | null {
  const session = normalizeUuid(sessionId);
  if (session === null || storagePath.includes("..")) {
    return null;
  }
  const parts = storagePath.split("/");
  if (parts.length !== 2) {
    return null;
  }
  const study = normalizeUuid(parts[0] ?? "");
  if (study === null || parts[1]?.toLowerCase() !== `${session}.md`) {
    return null;
  }
  return `${study}/${session}.md`;
}

/**
 * Text of a downloaded draft. Browsers provide `Blob.text()`. Expo Go's Blob
 * does not, so the fallback is `FileReader`.
 *
 * @param blob - The file returned by Storage.
 * @returns The file's text.
 */
export function readDraftBlob(blob: Blob): Promise<string> {
  if (typeof blob.text === "function") {
    return blob.text();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => {
      reject(
        reader.error instanceof Error
          ? reader.error
          : new Error("Could not read the draft."),
      );
    };
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
        return;
      }
      reject(new Error("Could not read the draft."));
    };
    reader.readAsText(blob);
  });
}

/**
 * A draft the leader can read, or the reason one was not written.
 * A successful draft is kept for every leader of the study until one of
 * them regenerates it.
 */
export type DiscussionPlanResult =
  | { readonly ok: true; readonly draft: string }
  | { readonly ok: false; readonly message: string };

/**
 * True when this person may ask for a draft. Members never see the control,
 * and a draft session is not sent to the model.
 *
 * @param role - The caller's role in the study.
 * @param status - Session status.
 * @returns Whether the button is shown.
 */
export function canDraftDiscussionPlan(
  role: StudyRole,
  status: SessionStatus,
): boolean {
  return isStudyLeader(role) && status === "published";
}

/**
 * Sentence for a failed draft. `plan_failed` can be retried. Every other
 * code, including `plan_unavailable`, says a plan cannot be drafted.
 *
 * @param code - Error code from the function, or null when the body had none.
 * @returns The sentence the screen shows.
 */
export function discussionPlanFailureMessage(code: string | null): string {
  if (code === "plan_failed") {
    return DISCUSSION_PLAN_MESSAGES.failed;
  }
  return DISCUSSION_PLAN_MESSAGES.unavailable;
}

/**
 * Lowercases a UUID, or returns null when the value is not one.
 *
 * @param value - An id from the route.
 * @returns The lowercase id, or null.
 */
function normalizeUuid(value: string): string | null {
  const id = value.trim().toLowerCase();
  return UUID.test(id) ? id : null;
}
