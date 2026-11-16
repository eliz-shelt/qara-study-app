import { studyPath } from "../../studies/model/study-membership";

/**
 * Messages for the session list on a study home.
 */
export const STUDY_SESSION_MESSAGES = {
  couldNotLoad: "Could not load sessions. Try again.",
  empty: "Nothing's here yet.",
  newSession: "New session",
  draft: "Draft",
} as const;

const SESSION_STATUSES = ["draft", "published"] as const;

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/**
 * Status stored on `sessions`.
 */
export type SessionStatus = (typeof SESSION_STATUSES)[number];

/**
 * One session the signed-in person is allowed to see on a study.
 * Draft rows reach this type only when the database returned them.
 */
export type StudySession = {
  /** Session id. */
  readonly id: string;
  /** Session title. */
  readonly title: string;
  /** Informational meeting time, or null when the leader left it blank. */
  readonly meetingAt: string | null;
  /** Draft or published. */
  readonly status: SessionStatus;
  /** When the session was created, as an ISO timestamp. */
  readonly createdAt: string;
};

/**
 * A `sessions` row before validation.
 */
export type StudySessionSource = {
  /** Session id. */
  readonly id: string;
  /** Session title. */
  readonly title: string;
  /** Meeting time from `meeting_at`, or null. */
  readonly meeting_at: string | null;
  /** Status text from `sessions`. */
  readonly status: string;
  /** Creation time from `created_at`. */
  readonly created_at: string;
};

/**
 * Path of the draft author form for one study.
 *
 * @param studyId - Study that will own the session.
 * @returns The `/studies/<id>/sessions/new` path.
 */
export function newSessionPath(studyId: string): string {
  return `${studyPath(studyId)}/sessions/new`;
}

/**
 * Builds a session list row.
 * Returns null when the status is unknown or the title is blank.
 *
 * @param source - One row from `sessions`.
 * @returns The row the study home can show, or null.
 */
export function toStudySession(
  source: StudySessionSource,
): StudySession | null {
  if (
    !isSessionStatus(source.status) ||
    source.id.length === 0 ||
    source.title.trim().length === 0
  ) {
    return null;
  }

  return {
    id: source.id,
    title: source.title,
    meetingAt: source.meeting_at,
    status: source.status,
    createdAt: source.created_at,
  };
}

/**
 * Orders sessions newest first. Equal times break ties by id.
 *
 * @param sessions - Rows from one study.
 * @returns A new array. The input is left unchanged.
 */
export function sortStudySessions(
  sessions: readonly StudySession[],
): readonly StudySession[] {
  return [...sessions].sort((left, right) => {
    const byTime = right.createdAt.localeCompare(left.createdAt);
    if (byTime !== 0) {
      return byTime;
    }
    return right.id.localeCompare(left.id);
  });
}

/**
 * Formats a meeting time in local time, such as `November 15, 2026 at 7:30 PM`.
 *
 * @param iso - An ISO timestamp.
 * @returns The local meeting time, or null when `iso` is not a time.
 */
export function formatMeetingAt(iso: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  const hour24 = date.getHours();
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const minute = date.getMinutes().toString().padStart(2, "0");
  const suffix = hour24 >= 12 ? "PM" : "AM";
  const month = MONTHS[date.getMonth()];

  return `${month} ${date.getDate()}, ${date.getFullYear()} at ${hour12}:${minute} ${suffix}`;
}

/**
 * True when `value` is a session status.
 *
 * @param value - Status text from the database.
 * @returns Whether the study home can label this status.
 */
export function isSessionStatus(value: string): value is SessionStatus {
  return (SESSION_STATUSES as readonly string[]).includes(value);
}
