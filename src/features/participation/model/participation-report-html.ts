import { escapeHtml } from "../../../lib/escape-html";
import { REACTION_CHOICES } from "../../interaction/model/verse-reactions";
import {
  PARTICIPATION_MESSAGES,
  REPORT_SESSION_LIMIT,
} from "./participation-report";
import type {
  ParticipationReport,
  ReportSessionSummary,
} from "./participation-report";

/**
 * One stack in a bar chart.
 */
export type ChartSeries = {
  /** Legend label. */
  readonly label: string;
  /** Fill color. */
  readonly color: string;
  /** One value per category, in category order. */
  readonly values: readonly number[];
};

/**
 * A stacked bar chart with one bar per category.
 */
export type BarChart = {
  /** Short description for screen readers and the heading. */
  readonly title: string;
  /** Label under each bar. */
  readonly categories: readonly string[];
  /** Stacks, bottom to top. */
  readonly series: readonly ChartSeries[];
};

// A printed document cannot read the app's CSS variables, so these repeat
// the brand colors from global.css.
const REPORT_COLORS = {
  foreground: "#1c1917",
  muted: "#78716c",
  line: "#d6d3d1",
  accent: "#1d4e4a",
  brown: "#6f4e37",
  magenta: "#8e1a62",
} as const;

const CHART = {
  width: 640,
  height: 240,
  left: 40,
  right: 12,
  top: 20,
  bottom: 28,
  tickCount: 4,
} as const;

const STYLES = `
@page{margin:0.6in}
*{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:"Open Sans",Helvetica,Arial,sans-serif;color:${REPORT_COLORS.foreground};font-size:10pt;line-height:1.4;margin:0}
h1{font-size:18pt;margin:0 0 4pt}
h2{font-size:13pt;margin:20pt 0 6pt;break-after:avoid}
h3{font-size:11pt;margin:12pt 0 4pt;break-after:avoid}
p{margin:0 0 6pt}
.muted{color:${REPORT_COLORS.muted}}
table{border-collapse:collapse;width:100%;margin:0 0 8pt;break-inside:auto}
tr{break-inside:avoid}
th,td{border-bottom:1px solid ${REPORT_COLORS.line};padding:3pt 4pt;text-align:right}
th{font-weight:600;border-bottom-color:${REPORT_COLORS.muted}}
th:first-child,td:first-child,.text{text-align:left}
td.zero{color:${REPORT_COLORS.muted}}
figure{margin:0 0 8pt;break-inside:avoid}
svg{width:100%;height:auto}
.legend{display:flex;gap:12pt;margin:2pt 0 0}
.swatch{display:inline-block;width:8pt;height:8pt;margin-right:4pt;vertical-align:middle}
`;

/**
 * A printable participation report. Names and titles are escaped.
 *
 * @param report - The counted report.
 * @returns An HTML document.
 */
export function participationReportHtml(report: ParticipationReport): string {
  const title = `${PARTICIPATION_MESSAGES.reportTitle}: ${report.studyName}`;
  const body =
    report.sessions.length === 0
      ? "<p>This study has no published sessions yet.</p>"
      : [
          sessionKeyHtml(report.sessions),
          groupHtml(report),
          peopleHtml(report),
          reactionsHtml(report.sessions),
        ].join("");

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>${STYLES}</style></head><body>${headerHtml(report)}${body}</body></html>`;
}

/**
 * A stacked bar chart as inline SVG. Each bar shows its total above it.
 *
 * @param chart - Categories and stacks.
 * @returns An SVG element.
 */
export function barChartSvg(chart: BarChart): string {
  const totals = chart.categories.map((_, index) =>
    chart.series.reduce((sum, series) => sum + (series.values[index] ?? 0), 0),
  );
  const step = Math.max(1, Math.ceil(Math.max(0, ...totals) / CHART.tickCount));
  const axisMax = step * CHART.tickCount;
  const plotWidth = CHART.width - CHART.left - CHART.right;
  const plotHeight = CHART.height - CHART.top - CHART.bottom;
  const baseline = CHART.top + plotHeight;
  const band = plotWidth / Math.max(1, chart.categories.length);
  const barWidth = band * 0.6;
  const yFor = (value: number): number =>
    baseline - (value / axisMax) * plotHeight;

  const ticks = Array.from({ length: CHART.tickCount + 1 }, (_, index) => {
    const value = index * step;
    const y = yFor(value);
    return `<line x1="${CHART.left}" x2="${CHART.width - CHART.right}" y1="${y}" y2="${y}" stroke="${REPORT_COLORS.line}"/><text x="${CHART.left - 6}" y="${y + 4}" text-anchor="end" font-size="11" fill="${REPORT_COLORS.muted}">${value}</text>`;
  }).join("");

  const bars = chart.categories
    .map((category, index) => {
      const x = CHART.left + band * index + (band - barWidth) / 2;
      const center = x + barWidth / 2;
      let stacked = 0;
      const rects = chart.series
        .map((series) => {
          const value = series.values[index] ?? 0;
          if (value <= 0) {
            return "";
          }
          const top = yFor(stacked + value);
          const height = yFor(stacked) - top;
          stacked += value;
          return `<rect x="${x}" y="${top}" width="${barWidth}" height="${height}" fill="${series.color}"/>`;
        })
        .join("");
      const total = totals[index] ?? 0;
      return `${rects}<text x="${center}" y="${yFor(total) - 4}" text-anchor="middle" font-size="11">${total}</text><text x="${center}" y="${baseline + 16}" text-anchor="middle" font-size="11" fill="${REPORT_COLORS.muted}">${escapeHtml(category)}</text>`;
    })
    .join("");

  return `<svg viewBox="0 0 ${CHART.width} ${CHART.height}" role="img" aria-label="${escapeHtml(chart.title)}" xmlns="http://www.w3.org/2000/svg">${ticks}${bars}</svg>`;
}

/**
 * @param report - The counted report.
 * @returns The title block.
 */
function headerHtml(report: ParticipationReport): string {
  const sessionWord = report.sessions.length === 1 ? "session" : "sessions";
  const memberWord = report.memberCount === 1 ? "member" : "members";
  return `<h1>${PARTICIPATION_MESSAGES.reportTitle}</h1><p><strong>${escapeHtml(report.studyName)}</strong></p><p class="muted">Made ${escapeHtml(report.generatedLabel)}. Covers the ${report.sessions.length} most recent published ${sessionWord} (up to ${REPORT_SESSION_LIMIT}). The study has ${report.memberCount} current ${memberWord}.</p><p class="muted">Participation counts comments, questions, and replies. Reactions are anonymous, so they are counted for the group only.</p>`;
}

/**
 * @param sessions - Covered sessions.
 * @returns A table that maps each session number to its title and date.
 */
function sessionKeyHtml(sessions: readonly ReportSessionSummary[]): string {
  const rows = sessions
    .map(
      (session) =>
        `<tr><td>${session.number}</td><td class="text">${escapeHtml(session.title)}</td><td class="text">${escapeHtml(session.meetingLabel ?? "No meeting time")}</td></tr>`,
    )
    .join("");
  return `<h2>Sessions</h2><table><thead><tr><th>#</th><th class="text">Session</th><th class="text">Meeting</th></tr></thead><tbody>${rows}</tbody></table>`;
}

/**
 * @param report - The counted report.
 * @returns Group charts and the group table.
 */
function groupHtml(report: ParticipationReport): string {
  const categories = report.sessions.map((session) => String(session.number));
  const participantsChart = barChartSvg({
    title: "People who took part in each session",
    categories,
    series: [
      {
        label: "People who took part",
        color: REPORT_COLORS.accent,
        values: report.sessions.map((session) => session.participants),
      },
    ],
  });
  const contributionSeries: readonly ChartSeries[] = [
    {
      label: "Comments",
      color: REPORT_COLORS.accent,
      values: report.sessions.map((session) => session.contributions.comments),
    },
    {
      label: "Questions",
      color: REPORT_COLORS.brown,
      values: report.sessions.map((session) => session.contributions.questions),
    },
    {
      label: "Replies",
      color: REPORT_COLORS.magenta,
      values: report.sessions.map((session) => session.contributions.replies),
    },
  ];
  const contributionsChart = barChartSvg({
    title: "Comments, questions, and replies in each session",
    categories,
    series: contributionSeries,
  });

  const rows = report.sessions
    .map((session) =>
      numberRow(String(session.number), [
        session.participants,
        session.contributions.comments,
        session.contributions.questions,
        session.contributions.replies,
        session.contributions.total,
      ]),
    )
    .join("");

  return `<h2>Group participation</h2><h3>People who took part</h3><figure>${participantsChart}</figure><h3>Contributions</h3><figure>${contributionsChart}${legendHtml(contributionSeries)}</figure><table><thead><tr><th>Session</th><th>People</th><th>Comments</th><th>Questions</th><th>Replies</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table>`;
}

/**
 * @param report - The counted report.
 * @returns Per-person tables.
 */
function peopleHtml(report: ParticipationReport): string {
  const sessionHeads = report.sessions
    .map((session) => `<th>${session.number}</th>`)
    .join("");
  const bySession = report.people
    .map((person) => numberRow(person.name, person.perSession))
    .join("");
  const totals = report.people
    .map((person) =>
      numberRow(
        person.name,
        [
          person.totals.comments,
          person.totals.questions,
          person.totals.replies,
          person.totals.total,
        ],
        `${person.sessionsTakenPart} of ${report.sessions.length}`,
      ),
    )
    .join("");

  return `<h2>Individual participation</h2><h3>Contributions in each session</h3><table><thead><tr><th>Name</th>${sessionHeads}</tr></thead><tbody>${bySession}</tbody></table><h3>Totals</h3><table><thead><tr><th>Name</th><th>Comments</th><th>Questions</th><th>Replies</th><th>Total</th><th>Sessions</th></tr></thead><tbody>${totals}</tbody></table>`;
}

/**
 * @param sessions - Covered sessions.
 * @returns The reaction table.
 */
function reactionsHtml(sessions: readonly ReportSessionSummary[]): string {
  const heads = REACTION_CHOICES.map(
    (choice) => `<th>${choice.label}</th>`,
  ).join("");
  const rows = sessions
    .map((session) =>
      numberRow(String(session.number), [
        ...REACTION_CHOICES.map((choice) => session.reactions[choice.type]),
        session.reactionTotal,
      ]),
    )
    .join("");
  return `<h2>Reactions</h2><table><thead><tr><th>Session</th>${heads}<th>Total</th></tr></thead><tbody>${rows}</tbody></table>`;
}

/**
 * @param series - Chart stacks.
 * @returns A color key.
 */
function legendHtml(series: readonly ChartSeries[]): string {
  const items = series
    .map(
      (entry) =>
        `<span><span class="swatch" style="background:${entry.color}"></span>${escapeHtml(entry.label)}</span>`,
    )
    .join("");
  return `<div class="legend">${items}</div>`;
}

/**
 * A row with a label and numbers. Zeros are muted so activity stands out.
 *
 * @param label - First cell text.
 * @param values - Numeric cells.
 * @param trailing - Optional last cell text.
 * @returns A table row.
 */
function numberRow(
  label: string,
  values: readonly number[],
  trailing?: string,
): string {
  const cells = values
    .map((value) =>
      value === 0 ? `<td class="zero">0</td>` : `<td>${value}</td>`,
    )
    .join("");
  const last = trailing === undefined ? "" : `<td>${escapeHtml(trailing)}</td>`;
  return `<tr><td>${escapeHtml(label)}</td>${cells}${last}</tr>`;
}
