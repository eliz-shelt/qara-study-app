import { encodeVerseRef } from "../../../src/lib/bible";
import {
  ACTIVITY_MESSAGES,
  ACTIVITY_PAGE_SIZE,
  ACTIVITY_WINDOWS,
  DEFAULT_ACTIVITY_WINDOW_ID,
  activityCursorFilter,
  activityNextCursor,
  activityVerseLabel,
  activityWindowDays,
  selectActivityPage,
} from "../../../src/features/activity/model/activity-feed";
import type {
  ActivityCursor,
  ActivityPost,
  ActivitySelection,
  ActivityViewer,
} from "../../../src/features/activity/model/activity-feed";
import type { StudyRole } from "../../../src/features/studies/model/study-membership";

const NOW = new Date("2026-11-28T12:00:00.000Z");
const VIEWER_ID = "viewer";
const OTHER_ID = "other";
const STUDY_A = "study-a";
const STUDY_B = "study-b";
const JOHN_1_1 = encodeVerseRef({ book: 43, chapter: 1, verse: 1 });
const JOHN_1_5 = encodeVerseRef({ book: 43, chapter: 1, verse: 5 });

/**
 * A viewer who belongs to the given studies.
 */
function viewer(
  roles: readonly (readonly [string, StudyRole])[],
): ActivityViewer {
  return {
    userId: VIEWER_ID,
    memberships: roles.map(([studyId, role]) => ({ studyId, role })),
  };
}

/**
 * One post inside the default window, on study A, written by someone else.
 */
function post(overrides: Partial<ActivityPost> = {}): ActivityPost {
  return {
    id: "post-1",
    createdAt: "2026-11-27T12:00:00.000Z",
    studyId: STUDY_A,
    studyName: "Study A",
    sessionId: "session-1",
    sessionTitle: "In the beginning",
    authorId: OTHER_ID,
    authorName: "Ada",
    kind: "comment",
    isPublic: true,
    deleted: false,
    body: "The words",
    startRef: JOHN_1_1,
    endRef: JOHN_1_1,
    ...overrides,
  };
}

/**
 * Selects a page with the default window and no cursor unless the test overrides them.
 */
function page(
  posts: readonly ActivityPost[],
  roles: readonly (readonly [string, StudyRole])[],
  overrides: Partial<ActivitySelection> = {},
) {
  return selectActivityPage(posts, viewer(roles), {
    studyId: null,
    windowId: DEFAULT_ACTIVITY_WINDOW_ID,
    now: NOW,
    cursor: null,
    ...overrides,
  });
}

describe("activity windows", () => {
  it("offers 1 day, 7 days, 30 days, and 3 months, and defaults to 7 days", () => {
    expect(ACTIVITY_WINDOWS.map((window) => window.label)).toEqual([
      "1 day",
      "7 days",
      "30 days",
      "3 months",
    ]);
    expect(
      ACTIVITY_WINDOWS.map((window) => activityWindowDays(window.id)),
    ).toEqual([1, 7, 30, 90]);
    expect(activityWindowDays(DEFAULT_ACTIVITY_WINDOW_ID)).toBe(7);
  });
});

describe("selectActivityPage", () => {
  const member = [["study-a", "member"]] as const;
  const leader = [["study-a", "leader"]] as const;

  it("keeps public comments and questions inside the window, newest first", () => {
    const result = page(
      [
        post({ id: "older", createdAt: "2026-11-22T12:00:00.000Z" }),
        post({
          id: "question",
          kind: "question",
          createdAt: "2026-11-27T15:00:00.000Z",
        }),
        post({ id: "newer", createdAt: "2026-11-28T11:00:00.000Z" }),
      ],
      member,
    );

    expect(result.items.map((item) => item.id)).toEqual([
      "newer",
      "question",
      "older",
    ]);
    expect(result.items[1]?.kindLabel).toBe(ACTIVITY_MESSAGES.question);
    expect(result.nextCursor).toBeNull();
  });

  it("includes a post at the start of the window and drops one just outside it", () => {
    const result = page(
      [
        post({ id: "edge", createdAt: "2026-11-21T12:00:00.000Z" }),
        post({ id: "before", createdAt: "2026-11-21T11:59:59.999Z" }),
        post({ id: "future", createdAt: "2026-11-28T12:00:00.001Z" }),
      ],
      member,
      { windowId: "week" },
    );

    expect(result.items.map((item) => item.id)).toEqual(["edge"]);
  });

  it("uses the chosen window, so a 2 day old post is hidden for 1 day and shown for 7", () => {
    const posts = [post({ createdAt: "2026-11-26T12:00:00.000Z" })];

    expect(page(posts, member, { windowId: "day" }).items).toEqual([]);
    expect(page(posts, member, { windowId: "week" }).items).toHaveLength(1);
  });

  it("limits the list to the chosen study", () => {
    const result = page(
      [
        post({ id: "in-a", studyId: STUDY_A }),
        post({
          id: "in-b",
          studyId: STUDY_B,
          studyName: "Study B",
          sessionId: "session-b",
        }),
      ],
      [
        ["study-a", "member"],
        ["study-b", "member"],
      ],
      { studyId: STUDY_A },
    );

    expect(result.items.map((item) => item.id)).toEqual(["in-a"]);
  });

  it("hides a private question from another member and shows it to the asker and a leader", () => {
    const secret = post({
      id: "secret",
      kind: "question",
      isPublic: false,
      authorId: VIEWER_ID,
      authorName: "Quinn",
    });
    const someoneElses = post({
      id: "hidden",
      kind: "question",
      isPublic: false,
      authorId: OTHER_ID,
    });

    expect(
      page([secret, someoneElses], member).items.map((item) => item.id),
    ).toEqual(["secret"]);
    expect(
      page([someoneElses], leader).items.map((item) => item.kindLabel),
    ).toEqual([ACTIVITY_MESSAGES.privateQuestion]);
    expect(
      page([someoneElses], [["study-a", "admin"]]).items.map((item) => item.id),
    ).toEqual(["hidden"]);
  });

  it("hides a private question from a leader of a different study", () => {
    const result = page(
      [
        post({
          id: "other-study",
          studyId: STUDY_B,
          kind: "question",
          isPublic: false,
        }),
      ],
      [
        ["study-a", "leader"],
        ["study-b", "member"],
      ],
    );

    expect(result.items).toEqual([]);
  });

  it("drops deleted posts, private comments, and posts from a study the viewer has left", () => {
    const result = page(
      [
        post({ id: "deleted", deleted: true }),
        post({ id: "private-comment", isPublic: false }),
        post({ id: "left", studyId: "study-gone" }),
      ],
      member,
    );

    expect(result.items).toEqual([]);
  });

  it("pages 100 at a time and keeps the next page inside the window", () => {
    const posts = Array.from({ length: ACTIVITY_PAGE_SIZE + 2 }, (_, index) => {
      const created = new Date(NOW.getTime() - (index + 1) * 60 * 1000);
      return post({
        id: `post-${String(index).padStart(3, "0")}`,
        createdAt: created.toISOString(),
      });
    });
    posts.push(
      post({
        id: "too-old",
        createdAt: "2026-11-01T12:00:00.000Z",
      }),
    );

    const first = page(posts, member);
    expect(first.items).toHaveLength(ACTIVITY_PAGE_SIZE);
    expect(first.items[0]?.id).toBe("post-000");
    expect(first.nextCursor?.id).toBe("post-099");

    const second = page(posts, member, { cursor: first.nextCursor });
    expect(second.items.map((item) => item.id)).toEqual([
      "post-100",
      "post-101",
    ]);
    expect(second.items.some((item) => item.id === "too-old")).toBe(false);
    expect(second.nextCursor).toBeNull();
  });

  it("orders a shared timestamp by id and continues after that cursor", () => {
    const createdAt = "2026-11-27T12:00:00.000Z";
    const posts = [
      post({ id: "a", createdAt }),
      post({ id: "c", createdAt }),
      post({ id: "b", createdAt }),
    ];
    const first = page(posts, member);
    expect(first.items.map((item) => item.id)).toEqual(["c", "b", "a"]);

    const cursor: ActivityCursor = { createdAt, id: "c" };
    expect(
      page(posts, member, { cursor }).items.map((item) => item.id),
    ).toEqual(["b", "a"]);
  });

  it("names the verse, and a span that crosses verses", () => {
    expect(activityVerseLabel(JOHN_1_1, JOHN_1_1)).toBe("John 1:1");
    expect(activityVerseLabel(JOHN_1_1, JOHN_1_5)).toBe("John 1:1–5");

    const row = page([post({ endRef: JOHN_1_5, authorId: null })], member)
      .items[0];
    expect(row?.verseLabel).toBe("John 1:1–5");
    expect(row?.authorLabel).toBe("Former member.");
    expect(row?.sessionPath).toBe("/studies/study-a/sessions/session-1");
  });
});

describe("activityNextCursor", () => {
  const cursor = { createdAt: "2026-11-27T12:00:00.000Z", id: "post-1" };

  it("asks for another page only when this page was full", () => {
    expect(activityNextCursor(ACTIVITY_PAGE_SIZE, cursor)).toEqual(cursor);
    expect(activityNextCursor(ACTIVITY_PAGE_SIZE - 1, cursor)).toBeNull();
    expect(activityNextCursor(ACTIVITY_PAGE_SIZE, null)).toBeNull();
  });
});

describe("activityCursorFilter", () => {
  it("quotes the timestamp so the next page stays older than the cursor", () => {
    expect(
      activityCursorFilter({
        createdAt: "2026-11-27T12:00:00.000Z",
        id: "post-1",
      }),
    ).toBe(
      'created_at.lt."2026-11-27T12:00:00.000Z",and(created_at.eq."2026-11-27T12:00:00.000Z",id.lt."post-1")',
    );
  });
});
