import { emptyReactionTotals } from "../../../src/features/interaction/model/verse-reactions";
import {
  barChartSvg,
  participationReportHtml,
} from "../../../src/features/participation/model/participation-report-html";
import type { ParticipationReport } from "../../../src/features/participation/model/participation-report";

/**
 * @param overrides - Fields to change.
 * @returns A report with one session and one person.
 */
function report(
  overrides: Partial<ParticipationReport> = {},
): ParticipationReport {
  return {
    studyName: "John & friends",
    generatedLabel: "December 13, 2026 at 5:35 PM",
    memberCount: 1,
    sessions: [
      {
        number: 1,
        title: "The Word <b>",
        meetingLabel: null,
        participants: 1,
        contributions: { comments: 2, questions: 0, replies: 1, total: 3 },
        reactions: { ...emptyReactionTotals(), curious: 4 },
        reactionTotal: 4,
      },
    ],
    people: [
      {
        name: '<script>alert("x")</script>',
        perSession: [3],
        totals: { comments: 2, questions: 0, replies: 1, total: 3 },
        sessionsTakenPart: 1,
      },
    ],
    ...overrides,
  };
}

describe("participationReportHtml", () => {
  it("escapes names, titles, and the study name", () => {
    const html = participationReportHtml(report());
    expect(html).toContain("John &amp; friends");
    expect(html).toContain("The Word &lt;b&gt;");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>");
  });

  it("includes each section, the charts, and every reaction type", () => {
    const html = participationReportHtml(report());
    for (const heading of [
      "Sessions",
      "Group participation",
      "Individual participation",
      "Reactions",
    ]) {
      expect(html).toContain(`<h2>${heading}</h2>`);
    }
    expect(html.match(/<svg /g)).toHaveLength(2);
    for (const label of ["Happy", "Sad", "Angry", "Confused", "Curious"]) {
      expect(html).toContain(`<th>${label}</th>`);
    }
    expect(html).toContain("1 of 1");
    expect(html).toContain("No meeting time");
  });

  it("explains an empty study instead of printing empty tables", () => {
    const html = participationReportHtml(report({ sessions: [], people: [] }));
    expect(html).toContain("This study has no published sessions yet.");
    expect(html).not.toContain("<table>");
  });
});

describe("barChartSvg", () => {
  it("draws one bar per category with its stacked total", () => {
    const svg = barChartSvg({
      title: "Contributions",
      categories: ["1", "2"],
      series: [
        { label: "Comments", color: "#000", values: [2, 0] },
        { label: "Replies", color: "#111", values: [1, 0] },
      ],
    });
    expect(svg.match(/<rect /g)).toHaveLength(2);
    expect(svg).toContain(">3</text>");
    expect(svg).toContain('aria-label="Contributions"');
  });

  it("keeps a readable axis when every value is zero", () => {
    const svg = barChartSvg({
      title: "People",
      categories: ["1"],
      series: [{ label: "People", color: "#000", values: [0] }],
    });
    expect(svg).not.toContain("NaN");
    expect(svg).not.toContain("<rect ");
  });
});
