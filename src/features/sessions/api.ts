import { getSupabase } from "../../lib/supabase";
import {
  knownPassageErrorMessage,
  parseDraftSession,
  parseResource,
  parseSessionDetails,
  toAddPassageArgs,
  toResourceInsert,
  toSessionInsert,
  DRAFT_SESSION_MESSAGES,
} from "./model/draft-session";
import type {
  DraftSessionFailure,
  DraftSessionFormInput,
  NewDraftSession,
  ResourceFormInput,
  SaveDraftResult,
  SessionDetailsInput,
} from "./model/draft-session";
import type {
  CreateSessionResult,
  SessionCreateMode,
} from "./model/new-session-actions";
import { parsePassageCitation } from "./model/passage-citation";
import {
  assembleSessionReader,
  nextSort,
  publishErrorMessage,
  SESSION_READER_MESSAGES,
} from "./model/session-reader";
import type { SessionEditResult, SessionReader } from "./model/session-reader";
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
 * Saves a new session, then publishes it when that is what the form asked for.
 * A publish failure leaves the completed draft in place so the form can retry.
 *
 * @param studyId - Study the leader is authoring in.
 * @param input - Values from the author form.
 * @param mode - Store a draft, or store it and publish it.
 * @returns The new session, the form errors, or a saved draft that did not publish.
 */
export async function createStudySession(
  studyId: string,
  input: DraftSessionFormInput,
  mode: SessionCreateMode,
): Promise<CreateSessionResult> {
  const saved = await saveDraftSession(studyId, input);
  if (!saved.ok || mode === "draft") {
    return saved;
  }

  const published = await publishSession(saved.sessionId);
  if (!published.ok) {
    return {
      ok: false,
      publishFailed: true,
      sessionId: saved.sessionId,
      message: published.message,
    };
  }
  return saved;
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

/**
 * Loads one session the caller may read, with verses, footnotes, and resources.
 *
 * @param studyId - Study named in the route.
 * @param sessionId - Session to read.
 * @returns The reader model.
 * @throws {SessionsRequestError} When the session cannot be loaded or is not in this study.
 */
export async function readSession(
  studyId: string,
  sessionId: string,
): Promise<SessionReader> {
  const supabase = getSupabase();
  const session = await supabase
    .from("sessions")
    .select("id, study_id, title, meeting_at, status, translation")
    .eq("id", sessionId)
    .maybeSingle();

  if (session.error) {
    throw new SessionsRequestError(SESSION_READER_MESSAGES.couldNotLoad);
  }
  if (!session.data || session.data.study_id !== studyId) {
    throw new SessionsRequestError(SESSION_READER_MESSAGES.unavailable);
  }

  const [passages, resources, verses, footnotes] = await Promise.all([
    supabase
      .from("passages")
      .select("id, sort, start_ref, end_ref")
      .eq("session_id", sessionId),
    supabase
      .from("resources")
      .select("id, type, body, url, sort")
      .eq("session_id", sessionId),
    supabase.rpc("session_verses", { session_id: sessionId }),
    supabase.rpc("session_footnotes", { session_id: sessionId }),
  ]);

  if (
    passages.error ||
    !passages.data ||
    resources.error ||
    !resources.data ||
    verses.error ||
    !verses.data ||
    footnotes.error ||
    !footnotes.data
  ) {
    throw new SessionsRequestError(SESSION_READER_MESSAGES.couldNotLoad);
  }

  const reader = assembleSessionReader({
    studyId,
    session: session.data,
    passages: passages.data,
    verses: verses.data,
    footnotes: footnotes.data,
    resources: resources.data,
  });
  if (!reader) {
    throw new SessionsRequestError(SESSION_READER_MESSAGES.couldNotLoad);
  }
  return reader;
}

/**
 * Publishes a draft. Members can then read it. Publishing again leaves it published.
 *
 * @param sessionId - Draft a leader is publishing.
 * @returns Whether the session is published.
 */
export async function publishSession(
  sessionId: string,
): Promise<SessionEditResult> {
  const { error } = await getSupabase().rpc("publish_session", {
    session_id: sessionId,
  });
  if (error) {
    return { ok: false, message: publishErrorMessage(error) };
  }
  return { ok: true };
}

/**
 * Updates the title and meeting time of a draft. Status stays draft.
 *
 * @param sessionId - Draft a leader is editing.
 * @param input - Title and meeting fields from the draft editor.
 * @returns Whether the session details were saved.
 */
export async function updateSessionDetails(
  sessionId: string,
  input: SessionDetailsInput,
): Promise<SessionEditResult> {
  const parsed = parseSessionDetails(input);
  if (!parsed.ok) {
    return {
      ok: false,
      message:
        parsed.fieldErrors.title ??
        parsed.fieldErrors.meetingDate ??
        parsed.fieldErrors.meetingTime ??
        SESSION_READER_MESSAGES.couldNotSaveDetails,
    };
  }

  const { error } = await getSupabase()
    .from("sessions")
    .update({
      title: parsed.value.title,
      meeting_at: parsed.value.meetingAt,
    })
    .eq("id", sessionId);
  if (error) {
    return {
      ok: false,
      message: SESSION_READER_MESSAGES.couldNotSaveDetails,
    };
  }
  return { ok: true };
}

/**
 * Adds a passage to a session the leader can edit, then stores its order.
 *
 * @param sessionId - Session that will own the passage.
 * @param citation - Passage the leader typed.
 * @returns Whether the passage was added.
 */
export async function addSessionPassage(
  sessionId: string,
  citation: string,
): Promise<SessionEditResult> {
  const parsed = parsePassageCitation(citation);
  if (!parsed.ok) {
    return { ok: false, message: parsed.message };
  }

  const supabase = getSupabase();
  const existing = await supabase
    .from("passages")
    .select("sort")
    .eq("session_id", sessionId);
  if (existing.error || !existing.data) {
    return { ok: false, message: SESSION_READER_MESSAGES.couldNotAddPassage };
  }

  const added = await supabase.rpc(
    "add_passage",
    toAddPassageArgs(sessionId, parsed.value),
  );
  if (
    added.error ||
    typeof added.data !== "string" ||
    added.data.length === 0
  ) {
    return {
      ok: false,
      message:
        knownPassageErrorMessage(added.error) ??
        SESSION_READER_MESSAGES.couldNotAddPassage,
    };
  }

  const sorted = await supabase
    .from("passages")
    .update({ sort: nextSort(existing.data.map((row) => row.sort)) })
    .eq("id", added.data);
  if (sorted.error) {
    return { ok: false, message: SESSION_READER_MESSAGES.couldNotAddPassage };
  }
  return { ok: true };
}

/**
 * Removes a passage. Verse text stays in the shared scripture table.
 *
 * @param passageId - Passage to delete.
 * @returns Whether the passage was removed.
 */
export async function removeSessionPassage(
  passageId: string,
): Promise<SessionEditResult> {
  const { error } = await getSupabase()
    .from("passages")
    .delete()
    .eq("id", passageId);
  if (error) {
    return {
      ok: false,
      message: SESSION_READER_MESSAGES.couldNotRemovePassage,
    };
  }
  return { ok: true };
}

/**
 * Inserts a resource, or updates the body and URL of one that already exists.
 *
 * @param sessionId - Session that owns the resource.
 * @param resourceId - Resource to update, or null to insert one.
 * @param input - Note or link from the editor.
 * @returns Whether the resource was saved.
 */
export async function saveSessionResource(
  sessionId: string,
  resourceId: string | null,
  input: ResourceFormInput,
): Promise<SessionEditResult> {
  const parsed = parseResource(input);
  if (!parsed.ok) {
    return { ok: false, message: parsed.error.message };
  }

  const supabase = getSupabase();
  if (resourceId === null) {
    const existing = await supabase
      .from("resources")
      .select("sort")
      .eq("session_id", sessionId);
    if (existing.error || !existing.data) {
      return {
        ok: false,
        message: SESSION_READER_MESSAGES.couldNotSaveResource,
      };
    }
    const created = await supabase
      .from("resources")
      .insert(
        toResourceInsert(
          sessionId,
          parsed.value,
          nextSort(existing.data.map((row) => row.sort)),
        ),
      );
    if (created.error) {
      return {
        ok: false,
        message: SESSION_READER_MESSAGES.couldNotSaveResource,
      };
    }
    return { ok: true };
  }

  const updated = await supabase
    .from("resources")
    .update({ body: parsed.value.body, url: parsed.value.url })
    .eq("id", resourceId);
  if (updated.error) {
    return { ok: false, message: SESSION_READER_MESSAGES.couldNotSaveResource };
  }
  return { ok: true };
}

/**
 * Removes a member-visible resource.
 *
 * @param resourceId - Resource to delete.
 * @returns Whether the resource was removed.
 */
export async function removeSessionResource(
  resourceId: string,
): Promise<SessionEditResult> {
  const { error } = await getSupabase()
    .from("resources")
    .delete()
    .eq("id", resourceId);
  if (error) {
    return {
      ok: false,
      message: SESSION_READER_MESSAGES.couldNotRemoveResource,
    };
  }
  return { ok: true };
}
