import { getSupabase } from "../../lib/supabase";
import { parseReactionCounts } from "../interaction/model/verse-reactions";
import { listStudyMembers } from "../studies/api";
import { ParticipationRequestError } from "./model/participation-error";
import {
  PARTICIPATION_MESSAGES,
  selectReportSessions,
  sumReactionTotals,
  toPostContributionKind,
} from "./model/participation-report";
import type {
  ParticipationReportSource,
  ReportContribution,
  ReportMember,
  ReportSession,
  SessionReactionTotals,
} from "./model/participation-report";

// Matches `max_rows` in supabase/config.toml. A shorter page is the last one.
const PAGE_SIZE = 1000;

/**
 * Loads what the participation report needs for one study. Posts and replies
 * are read through the leader's own SELECT policies, and reactions only
 * through `reaction_counts`, so no row names who reacted.
 *
 * @param studyId - Study the leader is exporting.
 * @param viewerUserId - Signed-in leader.
 * @param now - When the report is made.
 * @returns The report source for the most recent published sessions.
 * @throws {ParticipationRequestError} When any read fails.
 */
export async function readParticipationReportSource(
  studyId: string,
  viewerUserId: string,
  now: Date,
): Promise<ParticipationReportSource> {
  const [studyName, sessions, members] = await Promise.all([
    readStudyName(studyId),
    readPublishedSessions(studyId),
    readMembers(studyId, viewerUserId),
  ]);
  const covered = selectReportSessions(sessions);
  const sessionIds = covered.map((session) => session.id);

  const [posts, replies, reactions] =
    sessionIds.length === 0
      ? [[], [], []]
      : await Promise.all([
          readPostContributions(sessionIds),
          readReplyContributions(sessionIds),
          Promise.all(sessionIds.map(readSessionReactions)),
        ]);

  return {
    studyName,
    generatedAt: now.toISOString(),
    sessions: covered,
    members,
    contributions: [...posts, ...replies],
    reactions,
  };
}

/**
 * @param studyId - Study to name.
 * @returns The study name.
 */
async function readStudyName(studyId: string): Promise<string> {
  const { data, error } = await getSupabase()
    .from("studies")
    .select("name")
    .eq("id", studyId)
    .maybeSingle();
  if (error || !data) {
    throw new ParticipationRequestError(PARTICIPATION_MESSAGES.couldNotLoad);
  }
  return data.name;
}

/**
 * @param studyId - Study whose sessions to read.
 * @returns Every published session of the study.
 */
async function readPublishedSessions(
  studyId: string,
): Promise<readonly ReportSession[]> {
  const { data, error } = await getSupabase()
    .from("sessions")
    .select("id, title, meeting_at, created_at")
    .eq("study_id", studyId)
    .eq("status", "published");
  if (error) {
    throw new ParticipationRequestError(PARTICIPATION_MESSAGES.couldNotLoad);
  }
  return data.map((row) => ({
    id: row.id,
    title: row.title,
    meetingAt: row.meeting_at,
    createdAt: row.created_at,
  }));
}

/**
 * @param studyId - Study whose members to read.
 * @param viewerUserId - Signed-in leader.
 * @returns Current members with display names.
 */
async function readMembers(
  studyId: string,
  viewerUserId: string,
): Promise<readonly ReportMember[]> {
  try {
    const members = await listStudyMembers(studyId, viewerUserId);
    return members.map((member) => ({
      userId: member.userId,
      displayName: member.displayName,
    }));
  } catch {
    throw new ParticipationRequestError(PARTICIPATION_MESSAGES.couldNotLoad);
  }
}

/**
 * @param sessionIds - Covered sessions.
 * @returns Comments and questions that were not deleted.
 */
async function readPostContributions(
  sessionIds: readonly string[],
): Promise<readonly ReportContribution[]> {
  const rows = await readAllRows((from, to) =>
    getSupabase()
      .from("posts")
      .select("session_id, author_id, kind")
      .in("session_id", sessionIds)
      .is("deleted_at", null)
      .order("id")
      .range(from, to),
  );
  return rows.map((row) => {
    const kind = toPostContributionKind(row.kind);
    if (kind === null) {
      throw new ParticipationRequestError(PARTICIPATION_MESSAGES.couldNotLoad);
    }
    return { sessionId: row.session_id, authorId: row.author_id, kind };
  });
}

/**
 * @param sessionIds - Covered sessions.
 * @returns Replies that were not deleted, placed in their post's session.
 */
async function readReplyContributions(
  sessionIds: readonly string[],
): Promise<readonly ReportContribution[]> {
  const rows = await readAllRows((from, to) =>
    getSupabase()
      .from("replies")
      .select("author_id, posts!inner(session_id)")
      .in("posts.session_id", sessionIds)
      .is("deleted_at", null)
      .order("id")
      .range(from, to),
  );
  return rows.map((row) => ({
    sessionId: row.posts.session_id,
    authorId: row.author_id,
    kind: "reply",
  }));
}

/**
 * @param sessionId - A covered session.
 * @returns Anonymous totals of each reaction type.
 */
async function readSessionReactions(
  sessionId: string,
): Promise<SessionReactionTotals> {
  const { data, error } = await getSupabase().rpc("reaction_counts", {
    session_id: sessionId,
  });
  const counts = error ? null : parseReactionCounts(data);
  if (counts === null) {
    throw new ParticipationRequestError(PARTICIPATION_MESSAGES.couldNotLoad);
  }
  return { sessionId, totals: sumReactionTotals(counts) };
}

/**
 * Reads every page of a query.
 *
 * @param readPage - Reads rows `from` through `to`, inclusive.
 * @returns Every row.
 */
async function readAllRows<Row>(
  readPage: (
    from: number,
    to: number,
  ) => PromiseLike<{ readonly data: Row[] | null; readonly error: unknown }>,
): Promise<Row[]> {
  const rows: Row[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await readPage(from, from + PAGE_SIZE - 1);
    if (error || !data) {
      throw new ParticipationRequestError(PARTICIPATION_MESSAGES.couldNotLoad);
    }
    rows.push(...data);
    if (data.length < PAGE_SIZE) {
      return rows;
    }
  }
}
