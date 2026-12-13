import { formatMeetingAt } from "../../sessions/model/study-sessions";
import { emptyReactionTotals } from "../../interaction/model/verse-reactions";
import type {
  ReactionCount,
  ReactionTotals,
} from "../../interaction/model/verse-reactions";

/**
 * The report covers at most this many published sessions, newest last.
 */
export const REPORT_SESSION_LIMIT = 10;

/**
 * Name shown for contributions whose author left the study or deleted their account.
 */
export const FORMER_MEMBER_NAME = "Former member";

/**
 * Messages for the participation export.
 */
export const PARTICIPATION_MESSAGES = {
  exportLabel: "Export Participation",
  preparing: "Preparing report…",
  couldNotLoad: "Could not load participation. Try again.",
  couldNotOpen: "Could not open the report. Try again.",
  reportTitle: "Participation report",
} as const;

/**
 * Something a person wrote in a session. Reactions are not contributions,
 * because they stay anonymous (decision 008).
 */
export type ContributionKind = "comment" | "question" | "reply";

/**
 * A published session the report may cover.
 */
export type ReportSession = {
  /** Session id. */
  readonly id: string;
  /** Session title. */
  readonly title: string;
  /** Meeting time as an ISO timestamp, or null when it was left blank. */
  readonly meetingAt: string | null;
  /** Creation time as an ISO timestamp. */
  readonly createdAt: string;
};

/**
 * A current member of the study.
 */
export type ReportMember = {
  /** Auth user id. */
  readonly userId: string;
  /** Display name. */
  readonly displayName: string;
};

/**
 * One comment, question, or reply in a covered session.
 */
export type ReportContribution = {
  /** Session the contribution belongs to. */
  readonly sessionId: string;
  /** Author, or null when the account was deleted. */
  readonly authorId: string | null;
  /** What was written. */
  readonly kind: ContributionKind;
};

/**
 * Anonymous reaction totals for one session.
 */
export type SessionReactionTotals = {
  /** Session the totals belong to. */
  readonly sessionId: string;
  /** Count of each reaction type across the session's verses. */
  readonly totals: ReactionTotals;
};

/**
 * Everything the report is built from.
 */
export type ParticipationReportSource = {
  /** Study name for the heading. */
  readonly studyName: string;
  /** When the report was made, as an ISO timestamp. */
  readonly generatedAt: string;
  /** Covered sessions, oldest first. */
  readonly sessions: readonly ReportSession[];
  /** Current members. */
  readonly members: readonly ReportMember[];
  /** Contributions in the covered sessions. */
  readonly contributions: readonly ReportContribution[];
  /** Reaction totals for the covered sessions. */
  readonly reactions: readonly SessionReactionTotals[];
};

/**
 * Comments, questions, and replies, with their sum.
 */
export type ContributionCounts = {
  /** Comments written. */
  readonly comments: number;
  /** Questions asked, public or private. */
  readonly questions: number;
  /** Replies written. */
  readonly replies: number;
  /** Sum of the three. */
  readonly total: number;
};

/**
 * One covered session, with group totals.
 */
export type ReportSessionSummary = {
  /** Position in the report, starting at 1 for the oldest session. */
  readonly number: number;
  /** Session title. */
  readonly title: string;
  /** Formatted meeting time, or null when it was left blank. */
  readonly meetingLabel: string | null;
  /** Number of people who wrote at least once. */
  readonly participants: number;
  /** Group contribution totals. */
  readonly contributions: ContributionCounts;
  /** Anonymous reaction totals. */
  readonly reactions: ReactionTotals;
  /** Sum of every reaction type. */
  readonly reactionTotal: number;
};

/**
 * One person's contributions across the covered sessions.
 */
export type PersonParticipation = {
  /** Display name, or {@link FORMER_MEMBER_NAME}. */
  readonly name: string;
  /** Contribution total for each covered session, in report order. */
  readonly perSession: readonly number[];
  /** Totals across every covered session. */
  readonly totals: ContributionCounts;
  /** Number of covered sessions with at least one contribution. */
  readonly sessionsTakenPart: number;
};

/**
 * The finished report, ready to print.
 */
export type ParticipationReport = {
  /** Study name. */
  readonly studyName: string;
  /** Formatted time the report was made. */
  readonly generatedLabel: string;
  /** Number of current members. */
  readonly memberCount: number;
  /** Covered sessions, oldest first. */
  readonly sessions: readonly ReportSessionSummary[];
  /** Current members by name, then former members when they wrote. */
  readonly people: readonly PersonParticipation[];
};

/**
 * Mutable tallies while the report is being counted.
 */
type Tally = { comments: number; questions: number; replies: number };

const FORMER_MEMBER_KEY = "former-member";

/**
 * The most recent published sessions, oldest first. A session is placed by its
 * meeting time, or by when it was created when the meeting time is blank.
 *
 * @param sessions - Published sessions of one study.
 * @param limit - Most sessions to keep.
 * @returns At most `limit` sessions, oldest first.
 */
export function selectReportSessions(
  sessions: readonly ReportSession[],
  limit: number = REPORT_SESSION_LIMIT,
): readonly ReportSession[] {
  const ordered = [...sessions].sort((left, right) => {
    const byTime = sessionTime(left) - sessionTime(right);
    return byTime !== 0 ? byTime : left.id.localeCompare(right.id);
  });
  return limit > 0 ? ordered.slice(-limit) : [];
}

/**
 * Adds per-verse reaction counts into one total per type.
 *
 * @param counts - Counts from `reaction_counts` for one session.
 * @returns One total per type.
 */
export function sumReactionTotals(
  counts: readonly ReactionCount[],
): ReactionTotals {
  const totals = emptyReactionTotals();
  for (const row of counts) {
    totals[row.type] += row.count;
  }
  return totals;
}

/**
 * Reads a post kind.
 *
 * @param kind - `kind` from `posts`.
 * @returns The contribution kind, or null when the kind is unknown.
 */
export function toPostContributionKind(kind: string): ContributionKind | null {
  return kind === "comment" || kind === "question" ? kind : null;
}

/**
 * Counts participation for the covered sessions. Contributions outside those
 * sessions are ignored. Authors who are no longer members share one
 * {@link FORMER_MEMBER_NAME} row.
 *
 * @param source - Sessions, members, contributions, and reaction totals.
 * @returns The report.
 */
export function buildParticipationReport(
  source: ParticipationReportSource,
): ParticipationReport {
  const sessions = selectReportSessions(source.sessions);
  const sessionIndex = new Map(
    sessions.map((session, index) => [session.id, index]),
  );
  const memberIds = new Set(source.members.map((member) => member.userId));

  const personTallies = new Map<string, Tally[]>();
  const sessionTallies = sessions.map(emptyTally);
  const sessionParticipants = sessions.map(() => new Set<string>());

  for (const contribution of source.contributions) {
    const index = sessionIndex.get(contribution.sessionId);
    if (index === undefined) {
      continue;
    }
    const personKey =
      contribution.authorId !== null && memberIds.has(contribution.authorId)
        ? contribution.authorId
        : FORMER_MEMBER_KEY;
    const perSession = personTallies.get(personKey) ?? sessions.map(emptyTally);
    personTallies.set(personKey, perSession);
    addContribution(perSession[index], contribution.kind);
    addContribution(sessionTallies[index], contribution.kind);
    sessionParticipants[index]?.add(contribution.authorId ?? personKey);
  }

  const reactionsBySession = new Map(
    source.reactions.map((row) => [row.sessionId, row.totals]),
  );

  return {
    studyName: source.studyName,
    generatedLabel: formatMeetingAt(source.generatedAt) ?? source.generatedAt,
    memberCount: source.members.length,
    sessions: sessions.map((session, index) => {
      const reactions =
        reactionsBySession.get(session.id) ?? emptyReactionTotals();
      return {
        number: index + 1,
        title: session.title,
        meetingLabel:
          session.meetingAt === null
            ? null
            : formatMeetingAt(session.meetingAt),
        participants: sessionParticipants[index]?.size ?? 0,
        contributions: toCounts(sessionTallies[index] ?? emptyTally()),
        reactions,
        reactionTotal: Object.values(reactions).reduce(
          (sum, count) => sum + count,
          0,
        ),
      };
    }),
    people: reportPeople(source.members, personTallies, sessions.length),
  };
}

/**
 * Members sorted by name, then the former-member row when it has contributions.
 *
 * @param members - Current members.
 * @param tallies - Per-session tallies keyed by user id or the former-member key.
 * @param sessionCount - Number of covered sessions.
 * @returns One row per person.
 */
function reportPeople(
  members: readonly ReportMember[],
  tallies: ReadonlyMap<string, readonly Tally[]>,
  sessionCount: number,
): readonly PersonParticipation[] {
  const blank = Array.from({ length: sessionCount }, emptyTally);
  const people = [...members]
    .sort((left, right) => left.displayName.localeCompare(right.displayName))
    .map((member) =>
      toPerson(member.displayName, tallies.get(member.userId) ?? blank),
    );
  const former = tallies.get(FORMER_MEMBER_KEY);
  return former ? [...people, toPerson(FORMER_MEMBER_NAME, former)] : people;
}

/**
 * @param name - Name for the row.
 * @param perSession - One tally per covered session.
 * @returns The person's row.
 */
function toPerson(
  name: string,
  perSession: readonly Tally[],
): PersonParticipation {
  const counts = perSession.map(toCounts);
  const totals = perSession.reduce<Tally>(
    (sum, tally) => ({
      comments: sum.comments + tally.comments,
      questions: sum.questions + tally.questions,
      replies: sum.replies + tally.replies,
    }),
    emptyTally(),
  );
  return {
    name,
    perSession: counts.map((count) => count.total),
    totals: toCounts(totals),
    sessionsTakenPart: counts.filter((count) => count.total > 0).length,
  };
}

/**
 * @param tally - Tally to change. Ignored when missing.
 * @param kind - What was written.
 */
function addContribution(tally: Tally | undefined, kind: ContributionKind) {
  if (tally === undefined) {
    return;
  }
  if (kind === "comment") {
    tally.comments += 1;
  } else if (kind === "question") {
    tally.questions += 1;
  } else {
    tally.replies += 1;
  }
}

/**
 * @param tally - Counted contributions.
 * @returns The counts with their sum.
 */
function toCounts(tally: Tally): ContributionCounts {
  return {
    comments: tally.comments,
    questions: tally.questions,
    replies: tally.replies,
    total: tally.comments + tally.questions + tally.replies,
  };
}

/**
 * @returns A tally with every count at zero.
 */
function emptyTally(): Tally {
  return { comments: 0, questions: 0, replies: 0 };
}

/**
 * @param session - A covered session.
 * @returns Milliseconds used to order sessions. An unreadable time sorts first.
 */
function sessionTime(session: ReportSession): number {
  const meeting =
    session.meetingAt === null ? Number.NaN : Date.parse(session.meetingAt);
  if (!Number.isNaN(meeting)) {
    return meeting;
  }
  const created = Date.parse(session.createdAt);
  return Number.isNaN(created) ? 0 : created;
}
