import { emptyReactionTotals } from "../../../src/features/interaction/model/verse-reactions";
import {
  buildParticipationReport,
  FORMER_MEMBER_NAME,
  REPORT_SESSION_LIMIT,
  selectReportSessions,
  sumReactionTotals,
  toPostContributionKind,
} from "../../../src/features/participation/model/participation-report";
import type {
  ParticipationReportSource,
  ReportSession,
} from "../../../src/features/participation/model/participation-report";

/**
 * @param id - Session id.
 * @param day - Day of November 2026 for the meeting, or null for none.
 * @param createdDay - Day of October 2026 the session was created.
 * @returns A published session.
 */
function session(
  id: string,
  day: number | null,
  createdDay = 1,
): ReportSession {
  const pad = (value: number): string => value.toString().padStart(2, "0");
  return {
    id,
    title: `Session ${id}`,
    meetingAt: day === null ? null : `2026-11-${pad(day)}T19:00:00.000Z`,
    createdAt: `2026-10-${pad(createdDay)}T12:00:00.000Z`,
  };
}

/**
 * @param overrides - Fields to change.
 * @returns A report source with two members and two sessions.
 */
function source(
  overrides: Partial<ParticipationReportSource> = {},
): ParticipationReportSource {
  return {
    studyName: "John",
    generatedAt: "2026-12-13T22:35:00.000Z",
    sessions: [session("b", 8), session("a", 1)],
    members: [
      { userId: "u-zoe", displayName: "Zoe" },
      { userId: "u-ana", displayName: "Ana" },
    ],
    contributions: [],
    reactions: [],
    ...overrides,
  };
}

describe("selectReportSessions", () => {
  it("keeps the most recent ten, oldest first", () => {
    const sessions = Array.from({ length: 12 }, (_, index) =>
      session(`s${index + 1}`, index + 1),
    );
    const selected = selectReportSessions(sessions);
    expect(selected).toHaveLength(REPORT_SESSION_LIMIT);
    expect(selected[0]?.id).toBe("s3");
    expect(selected.at(-1)?.id).toBe("s12");
  });

  it("places a session with no meeting time by when it was created", () => {
    const selected = selectReportSessions([
      session("meets", 5),
      { ...session("blank", null), createdAt: "2026-11-20T00:00:00.000Z" },
    ]);
    expect(selected.map((row) => row.id)).toEqual(["meets", "blank"]);
  });

  it("returns nothing for a limit of zero", () => {
    expect(selectReportSessions([session("a", 1)], 0)).toEqual([]);
  });
});

describe("sumReactionTotals", () => {
  it("adds every verse into one total per type", () => {
    expect(
      sumReactionTotals([
        { verseRef: 43001001, type: "happy", count: 2 },
        { verseRef: 43001002, type: "happy", count: 1 },
        { verseRef: 43001002, type: "curious", count: 3 },
      ]),
    ).toEqual({ ...emptyReactionTotals(), happy: 3, curious: 3 });
  });
});

describe("toPostContributionKind", () => {
  it("accepts comments and questions only", () => {
    expect(toPostContributionKind("comment")).toBe("comment");
    expect(toPostContributionKind("question")).toBe("question");
    expect(toPostContributionKind("reply")).toBeNull();
  });
});

describe("buildParticipationReport", () => {
  it("counts each person by session and in total", () => {
    const report = buildParticipationReport(
      source({
        contributions: [
          { sessionId: "a", authorId: "u-ana", kind: "comment" },
          { sessionId: "a", authorId: "u-ana", kind: "reply" },
          { sessionId: "b", authorId: "u-ana", kind: "question" },
          { sessionId: "b", authorId: "u-zoe", kind: "comment" },
        ],
      }),
    );

    expect(report.people.map((person) => person.name)).toEqual(["Ana", "Zoe"]);
    expect(report.people[0]).toEqual({
      name: "Ana",
      perSession: [2, 1],
      totals: { comments: 1, questions: 1, replies: 1, total: 3 },
      sessionsTakenPart: 2,
    });
    expect(report.people[1]?.perSession).toEqual([0, 1]);
    expect(report.people[1]?.sessionsTakenPart).toBe(1);
  });

  it("counts the group per session, oldest first", () => {
    const report = buildParticipationReport(
      source({
        contributions: [
          { sessionId: "a", authorId: "u-ana", kind: "comment" },
          { sessionId: "a", authorId: "u-ana", kind: "comment" },
          { sessionId: "b", authorId: "u-ana", kind: "reply" },
          { sessionId: "b", authorId: "u-zoe", kind: "question" },
        ],
      }),
    );

    expect(report.sessions.map((row) => row.title)).toEqual([
      "Session a",
      "Session b",
    ]);
    expect(report.sessions.map((row) => row.number)).toEqual([1, 2]);
    expect(report.sessions[0]?.participants).toBe(1);
    expect(report.sessions[0]?.contributions.total).toBe(2);
    expect(report.sessions[1]?.participants).toBe(2);
    expect(report.sessions[1]?.contributions).toEqual({
      comments: 0,
      questions: 1,
      replies: 1,
      total: 2,
    });
  });

  it("groups authors who are no longer members into one row", () => {
    const report = buildParticipationReport(
      source({
        contributions: [
          { sessionId: "a", authorId: "u-left", kind: "comment" },
          { sessionId: "a", authorId: null, kind: "reply" },
        ],
      }),
    );

    expect(report.people.at(-1)?.name).toBe(FORMER_MEMBER_NAME);
    expect(report.people.at(-1)?.totals.total).toBe(2);
    expect(report.sessions[0]?.participants).toBe(2);
  });

  it("leaves out the former-member row when no former member wrote", () => {
    const report = buildParticipationReport(source());
    expect(report.people.map((person) => person.name)).toEqual(["Ana", "Zoe"]);
  });

  it("ignores contributions outside the covered sessions", () => {
    const report = buildParticipationReport(
      source({
        contributions: [
          { sessionId: "old", authorId: "u-ana", kind: "comment" },
        ],
      }),
    );
    expect(report.people[0]?.totals.total).toBe(0);
  });

  it("carries reaction totals per session without naming anyone", () => {
    const report = buildParticipationReport(
      source({
        reactions: [
          {
            sessionId: "b",
            totals: { ...emptyReactionTotals(), sad: 2, confused: 1 },
          },
        ],
      }),
    );

    expect(report.sessions[0]?.reactionTotal).toBe(0);
    expect(report.sessions[1]?.reactions.sad).toBe(2);
    expect(report.sessions[1]?.reactionTotal).toBe(3);
  });

  it("reports the member count and the session meeting time", () => {
    const report = buildParticipationReport(source());
    expect(report.memberCount).toBe(2);
    expect(report.sessions[0]?.meetingLabel).toMatch(/^November \d+, 2026 at /);
  });
});
