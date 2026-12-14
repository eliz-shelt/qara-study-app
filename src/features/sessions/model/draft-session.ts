import {
  PASSAGE_CITATION_MESSAGES,
  parsePassageCitation,
} from "./passage-citation";
import type { PassageRange } from "./passage-citation";

/**
 * Matches `sessions_title_length`.
 */
export const SESSION_TITLE_MAX_LENGTH = 200;

/**
 * Matches `resources_body_length`.
 */
export const RESOURCE_BODY_MAX_LENGTH = 4000;

/**
 * Matches `resources_url_format`.
 */
export const RESOURCE_URL_MAX_LENGTH = 2000;

const RESOURCE_TYPES = ["text", "link"] as const;

/**
 * Most characters a note field accepts while typing or pasting. Room past
 * {@link RESOURCE_BODY_MAX_LENGTH} lets the counter show how far over a
 * pasted note is, without letting a huge paste through.
 */
export const NOTE_INPUT_MAX_LENGTH = 5000;

/**
 * Counts characters the way Postgres `char_length` does, by code point, so an
 * emoji counts as one and a form count never disagrees with the database.
 *
 * @param text - Text to count.
 * @returns The number of characters.
 */
export function characterCount(text: string): number {
  return Array.from(text).length;
}

/**
 * Cuts note input at {@link NOTE_INPUT_MAX_LENGTH} characters, counted by
 * code point so an emoji is never split in half.
 *
 * @param text - Text from the note field.
 * @returns The text, cut to the input cap.
 */
export function limitNoteInput(text: string): string {
  const characters = Array.from(text);
  if (characters.length <= NOTE_INPUT_MAX_LENGTH) {
    return text;
  }
  return characters.slice(0, NOTE_INPUT_MAX_LENGTH).join("");
}

/**
 * Character counter shown under a note while the leader types.
 */
export type NoteLengthCounter = {
  /** Count over the limit, such as "12/4000". */
  readonly text: string;
  /** True when the note is past the limit and cannot be saved. */
  readonly overLimit: boolean;
};

/**
 * The counter for a note. Counts the trimmed text, as validation does.
 *
 * @param body - Current note text.
 * @returns The counter text and whether the note is over the limit.
 */
export function noteLengthCounter(body: string): NoteLengthCounter {
  const count = characterCount(body.trim());
  return {
    text: `${count}/${RESOURCE_BODY_MAX_LENGTH}`,
    overLimit: count > RESOURCE_BODY_MAX_LENGTH,
  };
}

const VERSE_NOT_FOUND = "verse_not_found";
const INVALID_INPUT = "invalid_input";
const INVALID_INPUT_CODE = "22023";
const TRANSLATION_UNAVAILABLE = "translation_unavailable";
const TRANSLATION_UNAVAILABLE_CODE = "0A000";
const SESSION_NOT_FOUND = "session_not_found";

/**
 * Messages the draft form shows. Database errors stay off the screen except
 * for the named passage failures the form can explain.
 */
export const DRAFT_SESSION_MESSAGES = {
  titleRequired: "Enter a title.",
  titleTooLong: `Title must be ${SESSION_TITLE_MAX_LENGTH} characters or fewer.`,
  meetingDateRequired: "Enter a meeting date.",
  meetingDateInvalid: "Enter a meeting date as YYYY-MM-DD.",
  meetingTimeRequired: "Enter a meeting time.",
  meetingTimeInvalid: "Enter a meeting time as HH:MM.",
  passageRequired: "Add a passage.",
  checkPassages: "Fix the passages above, then save again.",
  checkResources: "Fix the resource above, then save again.",
  noteRequired: "Enter a note.",
  noteTooLong: `Note must be ${RESOURCE_BODY_MAX_LENGTH} characters or fewer.`,
  labelTooLong: `Label must be ${RESOURCE_BODY_MAX_LENGTH} characters or fewer.`,
  urlRequired: "Enter a link, such as worldenglish.bible.",
  urlTooLong: `Link must be ${RESOURCE_URL_MAX_LENGTH} characters or fewer.`,
  resourceType: "Choose a note or a link.",
  couldNotSave: "Could not save the draft. Try again.",
  couldNotAddPassage: "Could not add that passage. Try again.",
  couldNotAddResource: "Could not add that resource. Try again.",
  draftSaved: "The draft was saved.",
  verseNotFound: "That passage is missing from the World English Bible.",
  translationUnavailable: "This session is not using the World English Bible.",
  sessionNotFound: "This session is not available.",
} as const;

/**
 * A field on the draft form, other than a passage or resource row.
 */
export type DraftSessionField = "title" | "meetingDate" | "meetingTime";

/**
 * Resource kind stored on `resources.type`.
 */
export type ResourceType = (typeof RESOURCE_TYPES)[number];

/**
 * Values collected from the draft form, before validation.
 */
export type DraftSessionFormInput = {
  /** Session title. */
  readonly title: string;
  /** Meeting date, `YYYY-MM-DD`, or blank when there is no meeting. */
  readonly meetingDate: string;
  /** Meeting time, `HH:MM` in local time, or blank when there is no meeting. */
  readonly meetingTime: string;
  /** Passage citations, in the order the leader added them. */
  readonly passages: readonly string[];
  /** Member-visible resources, in the order the leader added them. */
  readonly resources: readonly ResourceFormInput[];
};

/**
 * One resource row on the draft form, before validation.
 */
export type ResourceFormInput = {
  /** Note or link. */
  readonly type: string;
  /** Note text, or the optional label of a link. */
  readonly body: string;
  /** Link URL. Ignored for a note. */
  readonly url: string;
};

/**
 * A resource ready to insert.
 */
export type NewResource = {
  /** Note or link. */
  readonly type: ResourceType;
  /** Note text, link label, or null when a link has no label. */
  readonly body: string | null;
  /** Link URL, or null for a note. */
  readonly url: string | null;
};

/**
 * A draft ready to save. `translation` stays unset so the database default
 * remains `web`. `status` stays unset so the database default remains `draft`.
 */
export type NewDraftSession = {
  /** Trimmed title. */
  readonly title: string;
  /** Meeting time as an ISO timestamp, or null when the leader left it blank. */
  readonly meetingAt: string | null;
  /** Passages in form order. */
  readonly passages: readonly PassageRange[];
  /** Resources in form order. */
  readonly resources: readonly NewResource[];
};

/**
 * Columns a leader may insert on `sessions`.
 */
export type SessionInsert = {
  /** Study that owns the session. */
  readonly study_id: string;
  /** Trimmed title. */
  readonly title: string;
  /** Meeting time, or null. */
  readonly meeting_at: string | null;
};

/**
 * Arguments for `add_passage`.
 */
export type AddPassageArgs = {
  /** Session that will own the passage. */
  readonly session_id: string;
  /** First verse. */
  readonly start_ref: number;
  /** Last verse. */
  readonly end_ref: number;
};

/**
 * Columns a leader may insert on `resources`.
 */
export type ResourceInsert = {
  /** Session that owns the resource. */
  readonly session_id: string;
  /** Note or link. */
  readonly type: ResourceType;
  /** Note text, link label, or null. */
  readonly body: string | null;
  /** Link URL, or null for a note. */
  readonly url: string | null;
  /** Position in the session, starting at 0. */
  readonly sort: number;
};

/**
 * A field message for one resource row.
 */
export type ResourceFieldError = {
  /** Which input shows the message. */
  readonly field: "body" | "url";
  /** Message for that input. */
  readonly message: string;
};

/**
 * Field messages from a rejected draft, plus an optional form-level message.
 * `sessionId` is set when the session row exists and a later step failed.
 */
export type DraftSessionFailure = {
  readonly ok: false;
  /** First message for each invalid session field. */
  readonly fieldErrors: Partial<Record<DraftSessionField, string>>;
  /** Message for each passage row, or undefined when that row is valid. */
  readonly passageErrors: readonly (string | undefined)[];
  /** Message for each resource row, or undefined when that row is valid. */
  readonly resourceErrors: readonly (ResourceFieldError | undefined)[];
  /** Shown when the failure is not tied to one field. */
  readonly formMessage?: string;
  /** Set when the draft row was created and a passage or resource was not. */
  readonly sessionId?: string;
};

/**
 * A validated draft, or the field errors that blocked it.
 */
export type ParsedDraftSession =
  { readonly ok: true; readonly value: NewDraftSession } | DraftSessionFailure;

/**
 * Result of saving a draft.
 */
export type SaveDraftResult =
  { readonly ok: true; readonly sessionId: string } | DraftSessionFailure;

/**
 * A meeting instant, or the field that explains why the date and time failed.
 */
type ParsedMeeting =
  | { readonly ok: true; readonly value: string | null }
  | {
      readonly ok: false;
      readonly field: "meetingDate" | "meetingTime";
      readonly message: string;
    };

/**
 * A validated title, or the message that explains why it failed.
 */
type ParsedTitle =
  | { readonly ok: true; readonly value: string }
  | { readonly ok: false; readonly message: string };

/**
 * A validated resource, or the field message that explains why it failed.
 */
type ParsedResource =
  | { readonly ok: true; readonly value: NewResource }
  | { readonly ok: false; readonly error: ResourceFieldError };

/**
 * Title and meeting fields a leader can change on a draft.
 */
export type SessionDetailsInput = {
  /** Session title. */
  readonly title: string;
  /** Meeting date, `YYYY-MM-DD`, or blank. */
  readonly meetingDate: string;
  /** Meeting time, `HH:MM`, or blank. */
  readonly meetingTime: string;
};

/**
 * A validated title and meeting, or the fields that failed.
 */
export type ParsedSessionDetails =
  | {
      readonly ok: true;
      readonly value: {
        /** Trimmed title. */
        readonly title: string;
        /** Meeting time as an ISO timestamp, or null when both fields are blank. */
        readonly meetingAt: string | null;
      };
    }
  | {
      readonly ok: false;
      readonly fieldErrors: Partial<Record<DraftSessionField, string>>;
    };

/**
 * Validates a draft's title and meeting time. Passages and resources stay as they are.
 *
 * @param input - Title and meeting fields from the draft editor.
 * @returns The columns a leader may update, or the fields that failed.
 */
export function parseSessionDetails(
  input: SessionDetailsInput,
): ParsedSessionDetails {
  const fieldErrors: Partial<Record<DraftSessionField, string>> = {};
  const title = parseTitle(input.title);
  if (!title.ok) {
    fieldErrors.title = title.message;
  }

  const meeting = parseMeeting(input.meetingDate, input.meetingTime);
  if (!meeting.ok) {
    fieldErrors[meeting.field] = meeting.message;
  }

  if (!title.ok || !meeting.ok) {
    return { ok: false, fieldErrors };
  }

  return {
    ok: true,
    value: { title: title.value, meetingAt: meeting.value },
  };
}

/**
 * Validates the draft form. Does not write a session.
 *
 * @param input - Values from the author form.
 * @returns The draft to save, or every problem the form should show.
 */
export function parseDraftSession(
  input: DraftSessionFormInput,
): ParsedDraftSession {
  const fieldErrors: Partial<Record<DraftSessionField, string>> = {};
  const title = parseTitle(input.title);
  if (!title.ok) {
    fieldErrors.title = title.message;
  }

  const meeting = parseMeeting(input.meetingDate, input.meetingTime);
  if (!meeting.ok) {
    fieldErrors[meeting.field] = meeting.message;
  }

  const passageResults = input.passages.map((citation) =>
    parsePassageCitation(citation),
  );
  const passageErrors = passageResults.map((result) =>
    result.ok ? undefined : result.message,
  );
  const resourceResults = input.resources.map((resource) =>
    isBlankResource(resource) ? null : parseResource(resource),
  );
  const resourceErrors = resourceResults.map((result) =>
    result === null || result.ok ? undefined : result.error,
  );

  const formMessage = draftFormMessage({
    passageCount: input.passages.length,
    passagesInvalid: passageErrors.some((message) => message !== undefined),
    resourcesInvalid: resourceErrors.some((error) => error !== undefined),
  });

  const passagesOk = passageResults.every((result) => result.ok);
  const resourcesOk = resourceResults.every(
    (result) => result === null || result.ok,
  );
  if (!title.ok || !meeting.ok || !passagesOk || !resourcesOk || formMessage) {
    return {
      ok: false,
      fieldErrors,
      passageErrors,
      resourceErrors,
      ...(formMessage ? { formMessage } : {}),
    };
  }

  return {
    ok: true,
    value: {
      title: title.value,
      meetingAt: meeting.value,
      passages: passageResults.flatMap((result) =>
        result.ok ? [result.value] : [],
      ),
      resources: resourceResults.flatMap((result) =>
        result?.ok ? [result.value] : [],
      ),
    },
  };
}

/**
 * Maps a validated draft to the columns a leader may insert.
 * Status and translation are omitted on purpose.
 *
 * @param studyId - Study that will own the session.
 * @param draft - Title and meeting time that already passed validation.
 * @returns The insert payload.
 */
export function toSessionInsert(
  studyId: string,
  draft: Pick<NewDraftSession, "title" | "meetingAt">,
): SessionInsert {
  return {
    study_id: studyId,
    title: draft.title,
    meeting_at: draft.meetingAt,
  };
}

/**
 * Maps a passage to `add_passage` arguments.
 *
 * @param sessionId - Session that will own the passage.
 * @param passage - Encoded range.
 * @returns The RPC arguments.
 */
export function toAddPassageArgs(
  sessionId: string,
  passage: PassageRange,
): AddPassageArgs {
  return {
    session_id: sessionId,
    start_ref: passage.startRef,
    end_ref: passage.endRef,
  };
}

/**
 * Maps a resource to the columns a leader may insert.
 *
 * @param sessionId - Session that will own the resource.
 * @param resource - Note or link that already passed validation.
 * @param sort - Position in the session, starting at 0.
 * @returns The insert payload.
 */
export function toResourceInsert(
  sessionId: string,
  resource: NewResource,
  sort: number,
): ResourceInsert {
  return {
    session_id: sessionId,
    type: resource.type,
    body: resource.body,
    url: resource.url,
    sort,
  };
}

/**
 * User-facing message for a known `add_passage` failure.
 * Returns null when the error is not one of those, so the caller can show
 * a generic message instead of the database text.
 *
 * @param error - The PostgREST error, or null when the call returned no row.
 * @returns A message the form can show, or null.
 */
export function knownPassageErrorMessage(
  error: { readonly message: string; readonly code?: string } | null,
): string | null {
  const message = error?.message ?? "";
  if (message.includes(VERSE_NOT_FOUND)) {
    return DRAFT_SESSION_MESSAGES.verseNotFound;
  }
  if (message.includes(INVALID_INPUT) || error?.code === INVALID_INPUT_CODE) {
    return PASSAGE_CITATION_MESSAGES.verseDoesNotExist;
  }
  if (
    message.includes(TRANSLATION_UNAVAILABLE) ||
    error?.code === TRANSLATION_UNAVAILABLE_CODE
  ) {
    return DRAFT_SESSION_MESSAGES.translationUnavailable;
  }
  if (message.includes(SESSION_NOT_FOUND)) {
    return DRAFT_SESSION_MESSAGES.sessionNotFound;
  }
  return null;
}

/**
 * Combines a save failure with the notice that the draft row exists.
 *
 * @param failure - A rejected save.
 * @returns The form message, or null when there is nothing to show.
 */
export function draftSaveFormMessage(
  failure: DraftSessionFailure,
): string | null {
  if (!failure.formMessage) {
    return null;
  }
  if (!failure.sessionId) {
    return failure.formMessage;
  }
  return `${DRAFT_SESSION_MESSAGES.draftSaved} ${failure.formMessage}`;
}

/**
 * The sentence shown above Save when a list of rows cannot be saved yet.
 *
 * @param input - How many rows were entered, and whether any row failed.
 * @param input.passageCount - Number of passage rows.
 * @param input.passagesInvalid - True when a passage row has a message.
 * @param input.resourcesInvalid - True when a resource row has a message.
 * @returns The form message, or undefined when the rows themselves are fine.
 */
function draftFormMessage(input: {
  readonly passageCount: number;
  readonly passagesInvalid: boolean;
  readonly resourcesInvalid: boolean;
}): string | undefined {
  if (input.passageCount === 0) {
    return DRAFT_SESSION_MESSAGES.passageRequired;
  }
  if (input.passagesInvalid) {
    return DRAFT_SESSION_MESSAGES.checkPassages;
  }
  if (input.resourcesInvalid) {
    return DRAFT_SESSION_MESSAGES.checkResources;
  }
  return undefined;
}

/**
 * Trims a title and checks its length.
 *
 * @param title - Title typed on the form.
 * @returns The trimmed title, or a message.
 */
function parseTitle(title: string): ParsedTitle {
  const trimmed = title.trim();
  if (trimmed.length === 0) {
    return { ok: false, message: DRAFT_SESSION_MESSAGES.titleRequired };
  }
  if (trimmed.length > SESSION_TITLE_MAX_LENGTH) {
    return { ok: false, message: DRAFT_SESSION_MESSAGES.titleTooLong };
  }
  return { ok: true, value: trimmed };
}

/**
 * Parses an optional local meeting date and time.
 * Both fields must be blank, or both must be filled.
 *
 * @param meetingDate - `YYYY-MM-DD`, or blank.
 * @param meetingTime - `HH:MM`, or blank.
 * @returns An ISO timestamp, null when both fields are blank, or a field message.
 */
function parseMeeting(meetingDate: string, meetingTime: string): ParsedMeeting {
  const date = meetingDate.trim();
  const time = meetingTime.trim();
  if (date.length === 0 && time.length === 0) {
    return { ok: true, value: null };
  }
  if (date.length === 0) {
    return {
      ok: false,
      field: "meetingDate",
      message: DRAFT_SESSION_MESSAGES.meetingDateRequired,
    };
  }
  if (time.length === 0) {
    return {
      ok: false,
      field: "meetingTime",
      message: DRAFT_SESSION_MESSAGES.meetingTimeRequired,
    };
  }

  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!dateMatch) {
    return {
      ok: false,
      field: "meetingDate",
      message: DRAFT_SESSION_MESSAGES.meetingDateInvalid,
    };
  }

  const clock = parseClock(time);
  if (!clock) {
    return {
      ok: false,
      field: "meetingTime",
      message: DRAFT_SESSION_MESSAGES.meetingTimeInvalid,
    };
  }

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const instant = new Date(
    year,
    month - 1,
    day,
    clock.hour,
    clock.minute,
    0,
    0,
  );
  if (
    instant.getFullYear() !== year ||
    instant.getMonth() !== month - 1 ||
    instant.getDate() !== day
  ) {
    return {
      ok: false,
      field: "meetingDate",
      message: DRAFT_SESSION_MESSAGES.meetingDateInvalid,
    };
  }

  return { ok: true, value: instant.toISOString() };
}

/**
 * Parses a 24-hour clock time.
 *
 * @param time - `HH:MM`.
 * @returns The hour and minute, or null when the clock is not real.
 */
function parseClock(
  time: string,
): { readonly hour: number; readonly minute: number } | null {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  if (!match) {
    return null;
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) {
    return null;
  }
  return { hour, minute };
}

/**
 * True when a draft resource row was left empty, so the draft form can skip
 * it. A note is empty without text. A link is empty without a label or URL.
 *
 * @param input - A resource row from the form.
 * @returns Whether the row holds nothing to save.
 */
export function isBlankResource(input: ResourceFormInput): boolean {
  const bodyBlank = input.body.trim().length === 0;
  if (input.type === "text") {
    return bodyBlank;
  }
  return bodyBlank && input.url.trim().length === 0;
}

/**
 * Validates one note or link.
 * The draft form and the published-session editor both use this.
 *
 * @param input - A resource row from the form.
 * @returns The resource to insert, or the field that failed.
 */
export function parseResource(input: ResourceFormInput): ParsedResource {
  if (!isResourceType(input.type)) {
    return {
      ok: false,
      error: { field: "body", message: DRAFT_SESSION_MESSAGES.resourceType },
    };
  }
  if (input.type === "text") {
    return parseNote(input.body);
  }
  return parseLink(input.body, input.url);
}

/**
 * Validates a note. The URL is discarded.
 *
 * @param body - Note text.
 * @returns A text resource, or a body message.
 */
function parseNote(body: string): ParsedResource {
  const note = body.trim();
  if (note.length === 0) {
    return {
      ok: false,
      error: { field: "body", message: DRAFT_SESSION_MESSAGES.noteRequired },
    };
  }
  if (characterCount(note) > RESOURCE_BODY_MAX_LENGTH) {
    return {
      ok: false,
      error: { field: "body", message: DRAFT_SESSION_MESSAGES.noteTooLong },
    };
  }
  return { ok: true, value: { type: "text", body: note, url: null } };
}

/**
 * Adds `https://` when a link has no protocol.
 * An address that already names a protocol, including `http://`, stays as typed.
 * A blank value and a protocol-relative address stay unchanged so validation can reject them.
 *
 * @param url - URL typed on the form.
 * @returns The link to check and save.
 */
function withWebProtocol(url: string): string {
  const link = url.trim();
  if (
    link.length === 0 ||
    link.startsWith("//") ||
    /^[a-z][a-z0-9+.-]*:/i.test(link)
  ) {
    return link;
  }
  return `https://${link}`;
}

/**
 * Validates a link and its optional label.
 *
 * @param body - Label, or blank.
 * @param url - URL typed on the form.
 * @returns A link resource, or the field that failed.
 */
function parseLink(body: string, url: string): ParsedResource {
  const label = body.trim();
  if (characterCount(label) > RESOURCE_BODY_MAX_LENGTH) {
    return {
      ok: false,
      error: { field: "body", message: DRAFT_SESSION_MESSAGES.labelTooLong },
    };
  }

  const link = withWebProtocol(url);
  if (!/^https?:\/\/\S+$/i.test(link)) {
    return {
      ok: false,
      error: { field: "url", message: DRAFT_SESSION_MESSAGES.urlRequired },
    };
  }
  if (link.length > RESOURCE_URL_MAX_LENGTH) {
    return {
      ok: false,
      error: { field: "url", message: DRAFT_SESSION_MESSAGES.urlTooLong },
    };
  }

  return {
    ok: true,
    value: {
      type: "link",
      body: label.length === 0 ? null : label,
      url: link,
    },
  };
}

/**
 * True when `value` is a resource type the form can save.
 *
 * @param value - Type text from the form.
 * @returns Whether the value is `text` or `link`.
 */
function isResourceType(value: string): value is ResourceType {
  return (RESOURCE_TYPES as readonly string[]).includes(value);
}
