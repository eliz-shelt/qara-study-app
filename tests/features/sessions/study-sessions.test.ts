import {
  formatMeetingAt,
  newSessionPath,
  sortStudySessions,
  STUDY_SESSION_MESSAGES,
  toStudySession,
  type StudySession,
} from "../../../src/features/sessions/model/study-sessions";

/**
 * A session row for list tests.
 */
function session(
  overrides: Partial<StudySession> & Pick<StudySession, "id" | "createdAt">,
): StudySession {
  return {
    title: "John 1",
    meetingAt: null,
    status: "draft",
    ...overrides,
  };
}

describe("toStudySession", () => {
  it("keeps a draft so the study home can show it", () => {
    expect(
      toStudySession({
        id: "session-1",
        title: "John 1",
        meeting_at: null,
        status: "draft",
        created_at: "2026-11-08T00:00:00.000Z",
      }),
    ).toEqual({
      id: "session-1",
      title: "John 1",
      meetingAt: null,
      status: "draft",
      createdAt: "2026-11-08T00:00:00.000Z",
    });
  });

  it("rejects an unknown status", () => {
    expect(
      toStudySession({
        id: "session-1",
        title: "John 1",
        meeting_at: null,
        status: "archived",
        created_at: "2026-11-08T00:00:00.000Z",
      }),
    ).toBeNull();
  });
});

describe("sortStudySessions", () => {
  it("orders the newest session first", () => {
    const older = session({
      id: "older",
      createdAt: "2026-11-01T00:00:00.000Z",
    });
    const newer = session({
      id: "newer",
      createdAt: "2026-11-08T00:00:00.000Z",
      status: "published",
    });
    expect(sortStudySessions([older, newer]).map((item) => item.id)).toEqual([
      "newer",
      "older",
    ]);
  });
});

describe("formatMeetingAt", () => {
  it("formats a local meeting time", () => {
    const iso = new Date(2026, 10, 15, 19, 30).toISOString();
    expect(formatMeetingAt(iso)).toBe("November 15, 2026 at 7:30 PM");
    expect(formatMeetingAt(new Date(2026, 10, 15, 0, 5).toISOString())).toBe(
      "November 15, 2026 at 12:05 AM",
    );
  });

  it("returns null for a value that is not a time", () => {
    expect(formatMeetingAt("not-a-date")).toBeNull();
  });
});

describe("newSessionPath", () => {
  it("points at the draft form", () => {
    expect(newSessionPath("study-1")).toBe("/studies/study-1/sessions/new");
  });
});

describe("STUDY_SESSION_MESSAGES", () => {
  it("names an empty session list without blaming the person", () => {
    expect(STUDY_SESSION_MESSAGES.empty).toBe("Nothing's here yet.");
    expect(STUDY_SESSION_MESSAGES.newSession).toBe("New session");
  });
});
