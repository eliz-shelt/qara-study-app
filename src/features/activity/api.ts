import { getSupabase } from "../../lib/supabase";
import { ActivityRequestError } from "./model/activity-error";
import {
  ACTIVITY_MESSAGES,
  ACTIVITY_PAGE_SIZE,
  activityCursorFilter,
  activityNextCursor,
  activityWindowStart,
  isActivityVisible,
  presentActivityPost,
} from "./model/activity-feed";
import type {
  ActivityCursor,
  ActivityItem,
  ActivityPage,
  ActivityPost,
  ActivitySelection,
  ActivityViewer,
  ActivityWindowId,
} from "./model/activity-feed";

/**
 * One page request.
 */
export type ListActivityPageInput = {
  /** Signed-in person and their roles. The roles are the client-side check. */
  readonly viewer: ActivityViewer;
  /** Study to keep, or null for every study the viewer belongs to. */
  readonly studyId: string | null;
  /** How far back to look. */
  readonly windowId: ActivityWindowId;
  /** End of the previous page, or null for the first page. */
  readonly cursor: ActivityCursor | null;
  /** The moment this page was requested. */
  readonly now: Date;
};

/**
 * Reads one page of comments and questions the caller is allowed to read.
 * The `posts` SELECT policy hides another member's private question. This
 * query adds the study, the time frame, and the page.
 *
 * @param input - Viewer, filters, and cursor.
 * @returns The page, newest first.
 * @throws {ActivityRequestError} When the posts or the names cannot be loaded.
 */
export async function listActivityPage(
  input: ListActivityPageInput,
): Promise<ActivityPage> {
  try {
    const rows = await readPostRows(input);
    const names = await readDisplayNames(
      rows.flatMap((row) => (row.authorId ? [row.authorId] : [])),
    );
    const selection: Pick<ActivitySelection, "studyId" | "windowId" | "now"> = {
      studyId: input.studyId,
      windowId: input.windowId,
      now: input.now,
    };
    const items: ActivityItem[] = [];
    for (const row of rows) {
      const post = toActivityPost(row, names);
      if (isActivityVisible(post, input.viewer, selection)) {
        items.push(presentActivityPost(post));
      }
    }
    const last = rows[rows.length - 1];
    return {
      items,
      nextCursor: activityNextCursor(
        rows.length,
        last ? { createdAt: last.createdAt, id: last.id } : null,
      ),
    };
  } catch (error) {
    if (error instanceof ActivityRequestError) {
      throw error;
    }
    throw new ActivityRequestError(ACTIVITY_MESSAGES.couldNotLoad);
  }
}

/**
 * A post row joined to the session and study the caller can read.
 */
type ActivityPostRow = {
  /** Post id. */
  readonly id: string;
  /** ISO timestamp from `created_at`. */
  readonly createdAt: string;
  /** Author, or null. */
  readonly authorId: string | null;
  /** Comment or question text. */
  readonly body: string;
  /** Comment or question. */
  readonly kind: "comment" | "question";
  /** False for a private question. */
  readonly isPublic: boolean;
  /** First verse of the anchor. */
  readonly startRef: number;
  /** Last verse of the anchor. */
  readonly endRef: number;
  /** Session id. */
  readonly sessionId: string;
  /** Session title. */
  readonly sessionTitle: string;
  /** Study id. */
  readonly studyId: string;
  /** Study name. */
  readonly studyName: string;
};

/**
 * Loads the next page through the caller's grants.
 *
 * @param input - Filters and cursor.
 * @returns Rows newest first, at most one page.
 * @throws {ActivityRequestError} When the request fails or a row is unreadable.
 */
async function readPostRows(
  input: ListActivityPageInput,
): Promise<readonly ActivityPostRow[]> {
  const supabase = getSupabase();
  let request = supabase
    .from("posts")
    .select(
      "id, body, author_id, kind, is_public, created_at, start_ref, end_ref, sessions!inner(id, title, study_id, status, studies!inner(id, name))",
    )
    .is("deleted_at", null)
    .gte(
      "created_at",
      activityWindowStart(input.windowId, input.now).toISOString(),
    )
    .filter("sessions.status", "eq", "published");

  if (input.studyId !== null) {
    request = request.filter("sessions.study_id", "eq", input.studyId);
  }
  if (input.cursor !== null) {
    request = request.or(activityCursorFilter(input.cursor));
  }

  const { data, error } = await request
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(ACTIVITY_PAGE_SIZE);

  if (error || !data) {
    throw new ActivityRequestError(ACTIVITY_MESSAGES.couldNotLoad);
  }

  return data.map((row) => parsePostRow(row));
}

/**
 * Reads one embedded record. PostgREST returns an object for a many-to-one join
 * and sometimes a one-element array.
 *
 * @param value - The embedded value.
 * @returns The record, or null when it is missing.
 */
function firstRecord(value: unknown): Record<string, unknown> | null {
  const list = Array.isArray(value) ? (value as readonly unknown[]) : null;
  const candidate = list ? list[0] : value;
  if (
    typeof candidate !== "object" ||
    candidate === null ||
    Array.isArray(candidate)
  ) {
    return null;
  }
  return candidate as Record<string, unknown>;
}

/**
 * Reads a string field.
 *
 * @param record - One embedded row.
 * @param key - Field name.
 * @returns The string, or null when the field is not a string.
 */
function readString(
  record: Record<string, unknown>,
  key: string,
): string | null {
  const value = record[key];
  return typeof value === "string" ? value : null;
}

/**
 * Reads a number field.
 *
 * @param record - One embedded row.
 * @param key - Field name.
 * @returns The number, or null when the field is not a number.
 */
function readNumber(
  record: Record<string, unknown>,
  key: string,
): number | null {
  const value = record[key];
  return typeof value === "number" ? value : null;
}

/**
 * Maps one response row into the feed's post shape.
 *
 * @param row - A row from the posts select.
 * @returns The fields the feed needs.
 * @throws {ActivityRequestError} When the row is missing its session or study.
 */
function parsePostRow(row: unknown): ActivityPostRow {
  const record = firstRecord(row);
  if (!record) {
    throw new ActivityRequestError(ACTIVITY_MESSAGES.couldNotLoad);
  }

  const session = firstRecord(record.sessions);
  const study = session ? firstRecord(session.studies) : null;
  const id = readString(record, "id");
  const createdAt = readString(record, "created_at");
  const body = readString(record, "body");
  const kind = readString(record, "kind");
  const startRef = readNumber(record, "start_ref");
  const endRef = readNumber(record, "end_ref");
  const sessionId = session ? readString(session, "id") : null;
  const sessionTitle = session ? readString(session, "title") : null;
  const studyId = study ? readString(study, "id") : null;
  const studyName = study ? readString(study, "name") : null;
  const authorValue = record.author_id;
  const authorId = typeof authorValue === "string" ? authorValue : null;
  const isPublic = record.is_public;

  if (
    id === null ||
    createdAt === null ||
    body === null ||
    (kind !== "comment" && kind !== "question") ||
    startRef === null ||
    endRef === null ||
    sessionId === null ||
    sessionTitle === null ||
    studyId === null ||
    studyName === null ||
    typeof isPublic !== "boolean" ||
    (authorValue !== null && authorId === null)
  ) {
    throw new ActivityRequestError(ACTIVITY_MESSAGES.couldNotLoad);
  }

  return {
    id,
    createdAt,
    authorId,
    body,
    kind,
    isPublic,
    startRef,
    endRef,
    sessionId,
    sessionTitle,
    studyId,
    studyName,
  };
}

/**
 * Loads display names for authors the caller can read.
 *
 * @param authorIds - Distinct author ids. Empty skips the request.
 * @returns Names keyed by user id.
 * @throws {ActivityRequestError} When the profiles cannot be read.
 */
async function readDisplayNames(
  authorIds: readonly string[],
): Promise<ReadonlyMap<string, string>> {
  if (authorIds.length === 0) {
    return new Map();
  }

  const { data, error } = await getSupabase()
    .from("profiles")
    .select("id, display_name")
    .in("id", [...new Set(authorIds)]);
  if (error || !data) {
    throw new ActivityRequestError(ACTIVITY_MESSAGES.couldNotLoad);
  }

  return new Map(data.map((row) => [row.id, row.display_name]));
}

/**
 * Builds a post with the author's profile name attached.
 *
 * @param row - Parsed post row.
 * @param names - Display names for authors still readable.
 * @returns The post the visibility rule accepts.
 */
function toActivityPost(
  row: ActivityPostRow,
  names: ReadonlyMap<string, string>,
): ActivityPost {
  return {
    id: row.id,
    createdAt: row.createdAt,
    studyId: row.studyId,
    studyName: row.studyName,
    sessionId: row.sessionId,
    sessionTitle: row.sessionTitle,
    authorId: row.authorId,
    authorName: row.authorId ? (names.get(row.authorId) ?? null) : null,
    kind: row.kind,
    isPublic: row.isPublic,
    deleted: false,
    body: row.body,
    startRef: row.startRef,
    endRef: row.endRef,
  };
}
