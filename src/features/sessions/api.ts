import { getSupabase } from "../../lib/supabase";
import {
  knownPassageErrorMessage,
  parseDraftSession,
  toAddPassageArgs,
  toResourceInsert,
  toSessionInsert,
  DRAFT_SESSION_MESSAGES,
} from "./model/draft-session";
import type {
  DraftSessionFailure,
  DraftSessionFormInput,
  NewDraftSession,
  SaveDraftResult,
} from "./model/draft-session";
import { SessionsRequestError } from "./model/sessions-error";
import {
  sortStudySessions,
  STUDY_SESSION_MESSAGES,
  toStudySession,
} from "./model/study-sessions";
import type { StudySession } from "./model/study-sessions";

/**
 * Lists the sessions of one study that this person may read.
 * Leaders receive drafts. Members receive published sessions only,
 * because that is what the database returns.
 *
 * @param studyId - Study whose sessions to list.
 * @returns Sessions, newest first.
 */
export async function listStudySessions(
  studyId: string,
): Promise<readonly StudySession[]> {
  const { data, error } = await getSupabase()
    .from("sessions")
    .select("id, title, meeting_at, status, created_at")
    .eq("study_id", studyId);

  if (error || !data) {
    throw new SessionsRequestError(STUDY_SESSION_MESSAGES.couldNotLoad);
  }

  const sessions: StudySession[] = [];
  for (const row of data) {
    const session = toStudySession(row);
    if (!session) {
      throw new SessionsRequestError(STUDY_SESSION_MESSAGES.couldNotLoad);
    }
    sessions.push(session);
  }

  return sortStudySessions(sessions);
}

/**
 * Creates a draft session, then its passages and resources.
 * The insert leaves status and translation to the database defaults:
 * draft, and the World English Bible.
 *
 * @param studyId - Study the leader is authoring in.
 * @param input - Values from the author form.
 * @returns The new session id, or the form errors to show.
 */
export async function saveDraftSession(
  studyId: string,
  input: DraftSessionFormInput,
): Promise<SaveDraftResult> {
  const parsed = parseDraftSession(input);
  if (!parsed.ok) {
    return parsed;
  }

  const inserted = await getSupabase()
    .from("sessions")
    .insert(toSessionInsert(studyId, parsed.value))
    .select("id")
    .single();

  if (inserted.error || !inserted.data || inserted.data.id.length === 0) {
    return emptyFailure(DRAFT_SESSION_MESSAGES.couldNotSave);
  }

  const sessionId = inserted.data.id;
  const passageFailure = await addPassages(sessionId, parsed.value.passages);
  if (passageFailure) {
    return passageFailure;
  }

  return (
    (await addResources(sessionId, parsed.value.resources)) ?? {
      ok: true,
      sessionId,
    }
  );
}

/**
 * Adds each passage through `add_passage`, then stores its form order.
 * `add_passage` cannot set `sort`, and passage ids are not ordered.
 *
 * @param sessionId - Draft that owns the passages.
 * @param passages - Ranges in form order.
 * @returns A failure when one passage cannot be saved, or null when all are saved.
 */
async function addPassages(
  sessionId: string,
  passages: NewDraftSession["passages"],
): Promise<DraftSessionFailure | null> {
  const supabase = getSupabase();
  for (const [index, passage] of passages.entries()) {
    const added = await supabase.rpc(
      "add_passage",
      toAddPassageArgs(sessionId, passage),
    );
    if (
      added.error ||
      typeof added.data !== "string" ||
      added.data.length === 0
    ) {
      return emptyFailure(
        knownPassageErrorMessage(added.error) ??
          DRAFT_SESSION_MESSAGES.couldNotAddPassage,
        sessionId,
      );
    }

    const sorted = await supabase
      .from("passages")
      .update({ sort: index })
      .eq("id", added.data);
    if (sorted.error) {
      return emptyFailure(DRAFT_SESSION_MESSAGES.couldNotAddPassage, sessionId);
    }
  }

  return null;
}

/**
 * Inserts each resource in form order.
 *
 * @param sessionId - Draft that owns the resources.
 * @param resources - Notes and links in form order.
 * @returns A failure when one resource cannot be saved, or null when all are saved.
 */
async function addResources(
  sessionId: string,
  resources: NewDraftSession["resources"],
): Promise<DraftSessionFailure | null> {
  const supabase = getSupabase();
  for (const [index, resource] of resources.entries()) {
    const created = await supabase
      .from("resources")
      .insert(toResourceInsert(sessionId, resource, index));
    if (created.error) {
      return emptyFailure(
        DRAFT_SESSION_MESSAGES.couldNotAddResource,
        sessionId,
      );
    }
  }

  return null;
}

/**
 * A form failure with no field errors.
 *
 * @param formMessage - Sentence the form shows.
 * @param sessionId - Draft id when the session row already exists.
 * @returns The failure the form shows.
 */
function emptyFailure(
  formMessage: string,
  sessionId?: string,
): DraftSessionFailure {
  return {
    ok: false,
    fieldErrors: {},
    passageErrors: [],
    resourceErrors: [],
    formMessage,
    ...(sessionId ? { sessionId } : {}),
  };
}
