import { FunctionsHttpError } from "@supabase/supabase-js";

import { getSupabase } from "../../lib/supabase";
import {
  discussionPlanFailureMessage,
  discussionPlanObjectPath,
  discussionPlanReplacesFile,
  discussionPlanStoredPath,
  readDraftBlob,
  DISCUSSION_PLAN_MESSAGES,
} from "./model/discussion-plan";
import type { DiscussionPlanResult } from "./model/discussion-plan";
import { FacilitationRequestError } from "./model/facilitation-error";
import {
  facilitationErrorMessage,
  parseFacilitationSummary,
} from "./model/facilitation-summary";
import type { FacilitationSummary } from "./model/facilitation-summary";

/**
 * Loads the leaders-only summary. The database rejects a member, and this
 * function turns that rejection into the same message as a missing session.
 *
 * @param sessionId - Session a leader is reviewing.
 * @returns The parsed summary.
 * @throws {FacilitationRequestError} When the call fails or the payload is unusable.
 */
export async function readFacilitationSummary(
  sessionId: string,
): Promise<FacilitationSummary> {
  if (sessionId.length === 0) {
    throw new FacilitationRequestError(facilitationErrorMessage(null));
  }

  const { data, error } = await getSupabase().rpc("facilitation_summary", {
    session_id: sessionId,
  });
  if (error || data === null) {
    throw new FacilitationRequestError(facilitationErrorMessage(error));
  }

  const summary = parseFacilitationSummary(data);
  if (!summary) {
    throw new FacilitationRequestError(facilitationErrorMessage(null));
  }
  return summary;
}

/**
 * Asks for one draft. Saving the text for the study's leaders is separate.
 *
 * @param sessionId - Published session a leader is reviewing.
 * @param showPrinciples - Include the For Educators section.
 * @returns The draft, or a sentence explaining why it was not written.
 */
export async function requestDiscussionPlan(
  sessionId: string,
  showPrinciples: boolean,
): Promise<DiscussionPlanResult> {
  if (sessionId.length === 0) {
    return {
      ok: false,
      message: discussionPlanFailureMessage("invalid_input"),
    };
  }

  try {
    const invoked = await getSupabase().functions.invoke<unknown>(
      "draft-discussion-plan",
      { body: { sessionId, showPrinciples } },
    );
    if (invoked.error) {
      const code = await discussionPlanErrorCode(invoked.error);
      return { ok: false, message: discussionPlanFailureMessage(code) };
    }
    const draft = readDraft(invoked.data);
    if (draft === null) {
      return {
        ok: false,
        message: discussionPlanFailureMessage("plan_failed"),
      };
    }
    return { ok: true, draft };
  } catch {
    return { ok: false, message: discussionPlanFailureMessage("plan_failed") };
  }
}

/**
 * Reads the function's error code. A gateway rejection has no code.
 *
 * @param error - The error from `functions.invoke`.
 * @returns The code, or null.
 */
async function discussionPlanErrorCode(error: unknown): Promise<string | null> {
  if (!(error instanceof FunctionsHttpError)) {
    return null;
  }
  if (!(error.context instanceof Response)) {
    return null;
  }
  try {
    const payload = (await error.context.json()) as unknown;
    if (!isRecord(payload) || typeof payload.error !== "string") {
      return null;
    }
    return payload.error;
  } catch {
    return null;
  }
}

/**
 * @param value - Successful function JSON.
 * @returns The draft text, or null.
 */
function readDraft(value: unknown): string | null {
  if (!isRecord(value) || typeof value.draft !== "string") {
    return null;
  }
  const draft = value.draft.trim();
  return draft.length === 0 ? null : draft;
}

/**
 * @param value - Unknown JSON.
 * @returns Whether it is a plain object.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const DISCUSSION_PLAN_BUCKET = "discussion-plans";
const DISCUSSION_PLAN_MIME = "text/markdown";

/**
 * The draft every leader of this study shares, or null when none has been saved.
 *
 * @param studyId - Study that owns the session.
 * @param sessionId - Published session.
 * @returns The draft text.
 * @throws {FacilitationRequestError} When a saved draft cannot be read.
 */
export async function readSharedDiscussionPlan(
  studyId: string,
  sessionId: string,
): Promise<string | null> {
  const path = discussionPlanObjectPath(studyId, sessionId);
  if (path === null) {
    throw new FacilitationRequestError(DISCUSSION_PLAN_MESSAGES.couldNotLoad);
  }

  const row = await getSupabase()
    .from("discussion_plans")
    .select("storage_path")
    .eq("session_id", sessionId)
    .maybeSingle();
  if (row.error) {
    throw new FacilitationRequestError(DISCUSSION_PLAN_MESSAGES.couldNotLoad);
  }
  if (row.data === null) {
    return null;
  }
  const storedPath = discussionPlanStoredPath(row.data.storage_path, sessionId);
  if (storedPath === null) {
    throw new FacilitationRequestError(DISCUSSION_PLAN_MESSAGES.couldNotLoad);
  }

  const file = await getSupabase()
    .storage.from(DISCUSSION_PLAN_BUCKET)
    .download(storedPath);
  if (file.error || file.data === null) {
    throw new FacilitationRequestError(DISCUSSION_PLAN_MESSAGES.couldNotLoad);
  }
  const text = (await readDraftBlob(file.data)).trim();
  if (text.length === 0) {
    throw new FacilitationRequestError(DISCUSSION_PLAN_MESSAGES.couldNotLoad);
  }
  return text;
}

/**
 * Stores the study's shared draft. The first save inserts the file, and a
 * later save replaces it. The model is not called here.
 *
 * @param studyId - Study that owns the session.
 * @param sessionId - Published session.
 * @param draft - Draft text to keep.
 * @returns Whether the leaders' copy was saved.
 */
export async function saveSharedDiscussionPlan(
  studyId: string,
  sessionId: string,
  draft: string,
): Promise<boolean> {
  const path = discussionPlanObjectPath(studyId, sessionId);
  const text = draft.trim();
  if (path === null || text.length === 0) {
    return false;
  }

  const existing = await getSupabase()
    .from("discussion_plans")
    .select("session_id")
    .eq("session_id", sessionId)
    .maybeSingle();
  if (existing.error) {
    return false;
  }

  const uploaded = await getSupabase()
    .storage.from(DISCUSSION_PLAN_BUCKET)
    .upload(path, text, {
      contentType: DISCUSSION_PLAN_MIME,
      upsert: discussionPlanReplacesFile(existing.data !== null),
    });
  if (uploaded.error) {
    return false;
  }

  if (existing.data === null) {
    const inserted = await getSupabase().from("discussion_plans").insert({
      session_id: sessionId,
      storage_path: path,
    });
    if (inserted.error === null) {
      return true;
    }
    if (inserted.error.code === "23505") {
      return touchDiscussionPlan(sessionId);
    }
    await getSupabase().storage.from(DISCUSSION_PLAN_BUCKET).remove([path]);
    return false;
  }
  return touchDiscussionPlan(sessionId);
}

/**
 * Records that a leader replaced the shared file.
 *
 * @param sessionId - Published session.
 * @returns Whether the row's timestamp was updated.
 */
async function touchDiscussionPlan(sessionId: string): Promise<boolean> {
  const updated = await getSupabase()
    .from("discussion_plans")
    .update({ updated_at: new Date().toISOString() })
    .eq("session_id", sessionId);
  return updated.error === null;
}
