import { commentAuthorLabel } from "../../interaction/model/session-comments";
import {
  formatPassageCitation,
  sessionPath,
} from "../../sessions/model/session-reader";
import { isStudyLeader } from "../../studies/model/study-membership";
import type { StudyRole } from "../../studies/model/study-membership";

/**
 * How many comments and questions one page of the feed holds.
 */
export const ACTIVITY_PAGE_SIZE = 100;

/**
 * A day in the feed window. The choices are fixed lengths, not calendar months.
 */
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Time frames the feed offers. `days` is the length counted back from now.
 */
export const ACTIVITY_WINDOWS = [
  { id: "day", days: 1, label: "1 day" },
  { id: "week", days: 7, label: "7 days" },
  { id: "month", days: 30, label: "30 days" },
  { id: "quarter", days: 90, label: "3 months" },
] as const;

/**
 * One time frame id.
 */
export type ActivityWindowId = (typeof ACTIVITY_WINDOWS)[number]["id"];

/**
 * The feed opens on the last 7 days.
 */
export const DEFAULT_ACTIVITY_WINDOW_ID: ActivityWindowId = "week";

/**
 * Label for the study choice that does not limit the list.
 */
export const ALL_STUDIES_LABEL = "All studies";

/**
 * Sentences and labels the Activity screen shows.
 */
export const ACTIVITY_MESSAGES = {
  loading: "Loading activity…",
  empty: "Nothing's here yet.",
  couldNotLoad: "Could not load activity. Try again.",
  tryAgain: "Try again",
  comment: "Comment",
  question: "Question",
  privateQuestion: "Private question",
} as const;

/**
 * Kind label on one row.
 */
export type ActivityKindLabel = (typeof ACTIVITY_MESSAGES)[keyof Pick<
  typeof ACTIVITY_MESSAGES,
  "comment" | "question" | "privateQuestion"
>];

/**
 * The viewer's place in one study. Activity only lists studies they belong to.
 */
export type ActivityMembership = {
  /** Study id. */
  readonly studyId: string;
  /** Role in that study. */
  readonly role: StudyRole;
};

/**
 * Who is reading the feed.
 */
export type ActivityViewer = {
  /** Signed-in user id. */
  readonly userId: string;
  /** Studies this person belongs to. */
  readonly memberships: readonly ActivityMembership[];
};

/**
 * A comment or question before the feed decides whether to show it.
 */
export type ActivityPost = {
  /** Post id. */
  readonly id: string;
  /** When the post was created, as an ISO timestamp. */
  readonly createdAt: string;
  /** Study that owns the session. */
  readonly studyId: string;
  /** Study name. */
  readonly studyName: string;
  /** Session the post belongs to. */
  readonly sessionId: string;
  /** Session title. */
  readonly sessionTitle: string;
  /** Author, or null when the account is gone. */
  readonly authorId: string | null;
  /** Profile name, or null when none is available. */
  readonly authorName: string | null;
  /** Comment or question. */
  readonly kind: "comment" | "question";
  /** False for a private question. */
  readonly isPublic: boolean;
  /** True when the post is a tombstone. */
  readonly deleted: boolean;
  /** The words. Empty when the post is voice only. */
  readonly body: string;
  /** Verse where the span starts. */
  readonly startRef: number;
  /** Verse where the span ends. */
  readonly endRef: number;
};

/**
 * Where the next page starts. Items at this position were already shown.
 */
export type ActivityCursor = {
  /** `created_at` of the last item on the previous page. */
  readonly createdAt: string;
  /** Post id of that item. Breaks ties when two posts share a timestamp. */
  readonly id: string;
};

/**
 * The study and time frame the viewer chose, and the page they have reached.
 */
export type ActivitySelection = {
  /** Study to keep, or null for every study the viewer belongs to. */
  readonly studyId: string | null;
  /** How far back to look. */
  readonly windowId: ActivityWindowId;
  /** The moment the page was requested. */
  readonly now: Date;
  /** End of the previous page, or null for the first page. */
  readonly cursor: ActivityCursor | null;
};

/**
 * One row of the feed.
 */
export type ActivityItem = {
  /** Post id. */
  readonly id: string;
  /** Path of the session that holds the post. */
  readonly sessionPath: string;
  /** Comment, Question, or Private question. */
  readonly kindLabel: ActivityKindLabel;
  /** The words. */
  readonly body: string;
  /** Display name, or "Former member." */
  readonly authorLabel: string;
  /** Verse citation, or a span when the anchor crosses verses. */
  readonly verseLabel: string;
  /** Session title. */
  readonly sessionTitle: string;
  /** Study name. */
  readonly studyName: string;
};

/**
 * One page of the feed.
 */
export type ActivityPage = {
  /** Rows to show, newest first. */
  readonly items: readonly ActivityItem[];
  /** Passed back to read the following page. Null when the window is exhausted. */
  readonly nextCursor: ActivityCursor | null;
};

/**
 * Length of one time frame in days.
 *
 * @param windowId - Chosen time frame.
 * @returns 1, 7, 30, or 90.
 */
export function activityWindowDays(windowId: ActivityWindowId): number {
  const match = ACTIVITY_WINDOWS.find((window) => window.id === windowId);
  if (!match) {
    throw new Error(`Unknown activity window: ${windowId}`);
  }
  return match.days;
}

/**
 * The oldest instant still inside the time frame. A post at this instant is included.
 *
 * @param windowId - Chosen time frame.
 * @param now - The moment the page was requested.
 * @returns The inclusive start of the window.
 */
export function activityWindowStart(
  windowId: ActivityWindowId,
  now: Date,
): Date {
  return new Date(now.getTime() - activityWindowDays(windowId) * MS_PER_DAY);
}

/**
 * Label for a comment or question. A private question is named as private.
 *
 * @param kind - Comment or question.
 * @param isPublic - False only for a private question.
 * @returns The row's kind label.
 */
export function activityKindLabel(
  kind: ActivityPost["kind"],
  isPublic: boolean,
): ActivityKindLabel {
  if (kind === "question" && !isPublic) {
    return ACTIVITY_MESSAGES.privateQuestion;
  }
  if (kind === "question") {
    return ACTIVITY_MESSAGES.question;
  }
  return ACTIVITY_MESSAGES.comment;
}

/**
 * Verse citation for an anchor. A span that crosses verses shows the span.
 *
 * @param startRef - First verse.
 * @param endRef - Last verse.
 * @returns The citation, such as `John 1:1` or `John 1:1–5`.
 */
export function activityVerseLabel(startRef: number, endRef: number): string {
  return formatPassageCitation(startRef, endRef);
}

/**
 * True when this viewer may see this post in the chosen study and time frame.
 * A private question is visible to its asker and to a leader of that study.
 * Another member does not see it. Deleted posts and replies are not posts here.
 *
 * @param post - One comment or question.
 * @param viewer - The signed-in person and their roles.
 * @param selection - Study, time frame, and now. The cursor is ignored.
 * @returns Whether the row belongs in the feed.
 */
export function isActivityVisible(
  post: ActivityPost,
  viewer: ActivityViewer,
  selection: Pick<ActivitySelection, "studyId" | "windowId" | "now">,
): boolean {
  if (post.deleted) {
    return false;
  }
  if (selection.studyId !== null && post.studyId !== selection.studyId) {
    return false;
  }

  const role = viewer.memberships.find(
    (membership) => membership.studyId === post.studyId,
  )?.role;
  if (role === undefined) {
    return false;
  }

  const createdAt = Date.parse(post.createdAt);
  if (Number.isNaN(createdAt)) {
    return false;
  }
  const start = activityWindowStart(
    selection.windowId,
    selection.now,
  ).getTime();
  if (createdAt < start || createdAt > selection.now.getTime()) {
    return false;
  }

  if (post.kind === "comment") {
    return post.isPublic;
  }
  if (post.isPublic) {
    return true;
  }
  return post.authorId === viewer.userId || isStudyLeader(role);
}

/**
 * Compares two posts newest first. The id breaks a shared timestamp.
 *
 * @param left - One post.
 * @param right - The other post.
 * @returns A sort delta.
 */
function compareNewestFirst(left: ActivityPost, right: ActivityPost): number {
  const byTime = Date.parse(right.createdAt) - Date.parse(left.createdAt);
  if (byTime !== 0) {
    return byTime;
  }
  return right.id.localeCompare(left.id);
}

/**
 * True when `post` is strictly older than the cursor, in the same order as the feed.
 *
 * @param post - A candidate.
 * @param cursor - The last item already shown.
 * @returns Whether the candidate belongs on a later page.
 */
function isOlderThanCursor(
  post: ActivityPost,
  cursor: ActivityCursor,
): boolean {
  const byTime = Date.parse(post.createdAt) - Date.parse(cursor.createdAt);
  if (byTime !== 0) {
    return byTime < 0;
  }
  return post.id.localeCompare(cursor.id) < 0;
}

/**
 * The cursor for another server page. A short page means the window is finished.
 *
 * @param fetchedCount - Rows the server returned before the visibility check.
 * @param last - The oldest of those rows, or null when the page was empty.
 * @returns The next cursor, or null when this page was not full.
 */
export function activityNextCursor(
  fetchedCount: number,
  last: ActivityCursor | null,
): ActivityCursor | null {
  if (fetchedCount < ACTIVITY_PAGE_SIZE || last === null) {
    return null;
  }
  return last;
}

/**
 * PostgREST `or` filter for the next page. Values are quoted because a timestamp
 * contains characters PostgREST treats as syntax.
 *
 * @param cursor - The last item already shown.
 * @returns The filter string.
 */
export function activityCursorFilter(cursor: ActivityCursor): string {
  const createdAt = quoteFilterValue(cursor.createdAt);
  const id = quoteFilterValue(cursor.id);
  return `created_at.lt.${createdAt},and(created_at.eq.${createdAt},id.lt.${id})`;
}

/**
 * Quotes one PostgREST filter value.
 *
 * @param value - Timestamp or id from a row this app already loaded.
 * @returns The value wrapped in double quotes.
 */
function quoteFilterValue(value: string): string {
  return `"${value.replaceAll('"', "")}"`;
}

/**
 * Turns one visible post into a row. The caller has already decided it is visible.
 *
 * @param post - A comment or question that belongs on the feed.
 * @returns The row the screen renders.
 */
export function presentActivityPost(post: ActivityPost): ActivityItem {
  return {
    id: post.id,
    sessionPath: sessionPath(post.studyId, post.sessionId),
    kindLabel: activityKindLabel(post.kind, post.isPublic),
    body: post.body,
    authorLabel: commentAuthorLabel(post.authorId, post.authorName),
    verseLabel: activityVerseLabel(post.startRef, post.endRef),
    sessionTitle: post.sessionTitle,
    studyName: post.studyName,
  };
}

/**
 * Selects one page of the feed from candidate posts.
 * Newest first, at most {@link ACTIVITY_PAGE_SIZE}, and nothing outside the window.
 *
 * @param posts - Comments and questions to consider. Order does not matter.
 * @param viewer - The signed-in person and their roles.
 * @param selection - Study, time frame, now, and the previous page's cursor.
 * @returns The page and the cursor for the page after it.
 */
export function selectActivityPage(
  posts: readonly ActivityPost[],
  viewer: ActivityViewer,
  selection: ActivitySelection,
): ActivityPage {
  const visible = posts.filter((post) =>
    isActivityVisible(post, viewer, selection),
  );
  const cursor = selection.cursor;
  const remaining =
    cursor === null
      ? visible
      : visible.filter((post) => isOlderThanCursor(post, cursor));
  const sorted = [...remaining].sort(compareNewestFirst);
  const page = sorted.slice(0, ACTIVITY_PAGE_SIZE);
  const last = page[page.length - 1];
  const hasMore = sorted.length > ACTIVITY_PAGE_SIZE;
  return {
    items: page.map(presentActivityPost),
    nextCursor:
      hasMore && last ? { createdAt: last.createdAt, id: last.id } : null,
  };
}
