import { isValidVerseRef } from "../../../lib/bible";
import { REACTION_CHOICES } from "../../interaction/model/verse-reactions";
import type { ReactionType } from "../../interaction/model/verse-reactions";
import {
  formatPassageCitation,
  formatVerseCitation,
  sessionPath,
} from "../../sessions/model/session-reader";
import { isStudyLeader } from "../../studies/model/study-membership";
import type { StudyRole } from "../../studies/model/study-membership";

/**
 * Messages the facilitate screen shows.
 */
export const FACILITATION_MESSAGES = {
  couldNotLoad: "Could not load this facilitation summary. Try again.",
  unavailable: "This session is not available.",
  couldNotCheckReplies: "Could not check which public questions have replies.",
  noReactions: "No verse has a reaction yet.",
  noUnanswered: "Every public question has a reply.",
  noPublicQuestions: "There are no public questions.",
  noPrivate: "There are no private questions.",
  noPublicItems: "No public comments or questions.",
  voiceOnly: "Voice memo",
  deletedComment: "This comment has been deleted",
  deletedQuestion: "This question has been deleted",
  backToSession: "Back to session",
  stillInStudy: "This asker is still in the study.",
  leftStudy: "This asker is no longer in the study.",
} as const;

/**
 * Section titles, in the order the screen shows them.
 */
export const FACILITATION_SECTIONS = {
  feeling: "Reactions",
  unanswered: "Unanswered public questions",
  privateQuestions: "Private questions",
  publicItems: "Public comments and questions",
  participation: "Who has posted",
} as const;

const HARD_FEELING: readonly ReactionType[] = ["confused", "sad", "angry"];
const WARM_FEELING: readonly ReactionType[] = ["happy", "curious"];

/**
 * One reaction total. The database never sends a user id here.
 */
export type FacilitationReaction = {
  /** One of the five reaction types. */
  readonly type: ReactionType;
  /** How many members chose this type on the verse. */
  readonly count: number;
};

/**
 * Counts for one verse the session covers.
 */
export type FacilitationVerse = {
  /** Encoded verse reference. */
  readonly verseRef: number;
  /** Public comments whose anchor covers this verse. */
  readonly commentCount: number;
  /** Public questions whose anchor covers this verse. */
  readonly questionCount: number;
  /** Reactions on this verse. */
  readonly reactionCount: number;
  /** Totals by type. Empty when nobody reacted. */
  readonly reactions: readonly FacilitationReaction[];
};

/**
 * A public comment or question in the summary.
 */
export type FacilitationPost = {
  /** Post id. */
  readonly id: string;
  /** Comment or question. */
  readonly kind: "comment" | "question";
  /** Post text. Empty when the post is a voice memo or has been removed. */
  readonly body: string;
  /** True when the post has a voice memo. */
  readonly voice: boolean;
  /** True when the author removed the post. */
  readonly deleted: boolean;
  /** Author's display name, or "Former member". */
  readonly displayName: string;
  /** Author, or null when the account is gone. */
  readonly userId: string | null;
  /** First verse of the anchor. */
  readonly startRef: number;
  /** Last verse of the anchor. */
  readonly endRef: number;
};

/**
 * Public posts that start on one verse.
 */
export type FacilitationPublicGroup = {
  /** Verse where these posts start. */
  readonly verseRef: number;
  /** Comments and questions, oldest first. */
  readonly posts: readonly FacilitationPost[];
};

/**
 * A private question, active only while the asker is a member.
 */
export type FacilitationPrivateQuestion = {
  /** Post id. */
  readonly id: string;
  /** Question text. Empty when the question is a voice memo or has been removed. */
  readonly body: string;
  /** True when the question has a voice memo. */
  readonly voice: boolean;
  /** True when the author removed the question. */
  readonly deleted: boolean;
  /** Asker's display name, or "Former member". */
  readonly displayName: string;
  /** Asker, or null when the account is gone. */
  readonly userId: string | null;
  /** First verse of the anchor. */
  readonly startRef: number;
  /** Last verse of the anchor. */
  readonly endRef: number;
  /** True while the asker is a current member. */
  readonly active: boolean;
};

/**
 * A current member, named for the participation lists.
 */
export type FacilitationMember = {
  /** Member id. */
  readonly userId: string;
  /** Display name. */
  readonly displayName: string;
};

/**
 * The leaders-only summary returned by `facilitation_summary`.
 */
export type FacilitationSummary = {
  /** Covered verses, busiest first. */
  readonly verses: readonly FacilitationVerse[];
  /** Public comments and questions, grouped by starting verse. */
  readonly publicItems: readonly FacilitationPublicGroup[];
  /** Private questions, including ones that are no longer active. */
  readonly privateQuestions: readonly FacilitationPrivateQuestion[];
  /** Current members who commented or asked a question. */
  readonly membersWithPosts: readonly FacilitationMember[];
  /** Current members who have not. Reactions do not count. */
  readonly membersWithoutPosts: readonly FacilitationMember[];
};

/**
 * A reply the screen already loaded, used only to see whether a question has one.
 */
export type ReplyMarker = {
  /** Post the reply belongs to. */
  readonly postId: string;
  /** True when the reply was removed. */
  readonly deleted: boolean;
};

/**
 * One block of plain-language lines.
 */
export type FacilitationSection = {
  /** Heading the leader reads. */
  readonly title: string;
  /** Sentences under that heading. */
  readonly lines: readonly string[];
};

/**
 * The summary as sentences. No scores and no ranks.
 */
export type FacilitationCopy = {
  /** Sections in screen order. */
  readonly sections: readonly FacilitationSection[];
};

/**
 * Path of the facilitate screen for one session.
 *
 * @param studyId - Study that owns the session.
 * @param sessionId - Session to review.
 * @returns The `/studies/<studyId>/sessions/<sessionId>/facilitate` path.
 */
export function facilitatePath(studyId: string, sessionId: string): string {
  return `${sessionPath(studyId, sessionId)}/facilitate`;
}

/**
 * True when this role may open the facilitate screen. Members may not.
 *
 * @param role - The caller's role in the study.
 * @returns Whether the screen stays open.
 */
export function canOpenFacilitation(role: StudyRole): boolean {
  return isStudyLeader(role);
}

/**
 * Reads the jsonb payload. Returns null when a field is missing, a reaction
 * total carries anything other than a type and a count, or the counts disagree.
 *
 * @param value - The `facilitation_summary` payload.
 * @returns The summary, or null when it cannot be shown.
 */
export function parseFacilitationSummary(
  value: unknown,
): FacilitationSummary | null {
  if (!isRecord(value)) {
    return null;
  }
  const verses = parseVerses(value.verses);
  const publicItems = parsePublicItems(value.public_items);
  const privateQuestions = parsePrivateQuestions(value.private_questions);
  const membersWithPosts = parseMembers(value.members_with_posts);
  const membersWithoutPosts = parseMembers(value.members_without_posts);
  if (
    !verses ||
    !publicItems ||
    !privateQuestions ||
    !membersWithPosts ||
    !membersWithoutPosts
  ) {
    return null;
  }
  return {
    verses,
    publicItems,
    privateQuestions,
    membersWithPosts,
    membersWithoutPosts,
  };
}

/**
 * Turns the summary into the sentences the screen shows.
 * `replies` is null when the reply list could not be loaded. A removed reply
 * does not count as an answer.
 *
 * @param summary - Parsed summary.
 * @param replies - Replies on this session, or null when that read failed.
 * @returns Plain-language sections.
 */
export function describeFacilitation(
  summary: FacilitationSummary,
  replies: readonly ReplyMarker[] | null,
): FacilitationCopy {
  return {
    sections: [
      {
        title: FACILITATION_SECTIONS.feeling,
        lines: feelingLines(summary.verses),
      },
      {
        title: FACILITATION_SECTIONS.unanswered,
        lines: unansweredLines(summary, replies),
      },
      {
        title: FACILITATION_SECTIONS.privateQuestions,
        lines: privateLines(summary.privateQuestions),
      },
      {
        title: FACILITATION_SECTIONS.publicItems,
        lines: publicLines(summary.publicItems),
      },
      {
        title: FACILITATION_SECTIONS.participation,
        lines: [
          participationLine(
            "Posted a comment or question",
            summary.membersWithPosts,
          ),
          participationLine(
            "Have not posted a comment or question",
            summary.membersWithoutPosts,
          ),
        ],
      },
    ],
  };
}

/**
 * Explains a failed summary call. `session_not_found` stays the same message
 * a missing session would get, so a member learns nothing about another study.
 *
 * @param error - The error from the RPC, or null.
 * @returns A message safe to show.
 */
export function facilitationErrorMessage(
  error: { readonly message: string } | null,
): string {
  if (error?.message.includes("session_not_found")) {
    return FACILITATION_MESSAGES.unavailable;
  }
  return FACILITATION_MESSAGES.couldNotLoad;
}

/**
 * Sentences for verses that have reactions, with the hardest feeling named first.
 *
 * @param verses - Covered verses from the summary.
 * @returns The feeling section.
 */
function feelingLines(verses: readonly FacilitationVerse[]): readonly string[] {
  const withReactions = verses.filter((verse) => verse.reactionCount > 0);
  if (withReactions.length === 0) {
    return [FACILITATION_MESSAGES.noReactions];
  }

  const hard = withReactions.filter((verse) => hardCount(verse) > 0);
  const useHardFeeling = hard.length > 0;
  const pool = useHardFeeling ? hard : withReactions;
  const weight = useHardFeeling ? hardCount : warmCount;
  const highest = Math.max(...pool.map(weight));
  const named = pool.filter((verse) => weight(verse) === highest);
  const lead = feelingSentence(useHardFeeling, named);

  const details = [...withReactions].sort(compareFeeling).map(verseLine);
  return [lead, ...details];
}

/**
 * Public questions that have no reply still on them.
 *
 * @param summary - Parsed summary.
 * @param replies - Replies, or null when the reply read failed.
 * @returns The unanswered section.
 */
function unansweredLines(
  summary: FacilitationSummary,
  replies: readonly ReplyMarker[] | null,
): readonly string[] {
  const questions = publicQuestions(summary);
  if (questions.length === 0) {
    return [FACILITATION_MESSAGES.noPublicQuestions];
  }
  if (replies === null) {
    return [FACILITATION_MESSAGES.couldNotCheckReplies];
  }
  const answered = new Set(
    replies.filter((reply) => !reply.deleted).map((reply) => reply.postId),
  );
  const waiting = questions.filter((question) => !answered.has(question.id));
  if (waiting.length === 0) {
    return [FACILITATION_MESSAGES.noUnanswered];
  }
  return waiting.map(
    (question) =>
      `${spokenText(question)} on ${formatPassageCitation(question.startRef, question.endRef)}, from ${question.displayName}.`,
  );
}

/**
 * Private questions, each marked as active or not.
 *
 * @param questions - Private questions from the summary.
 * @returns The private section.
 */
function privateLines(
  questions: readonly FacilitationPrivateQuestion[],
): readonly string[] {
  if (questions.length === 0) {
    return [FACILITATION_MESSAGES.noPrivate];
  }
  return questions.map((question) => {
    const status = question.active
      ? FACILITATION_MESSAGES.stillInStudy
      : FACILITATION_MESSAGES.leftStudy;
    return `${spokenText(question)} on ${formatPassageCitation(question.startRef, question.endRef)}, from ${question.displayName}. ${status}`;
  });
}

/**
 * One participation sentence. Names are the summary's order.
 *
 * @param label - What this list means.
 * @param members - Members in that list.
 * @returns The sentence.
 */
function participationLine(
  label: string,
  members: readonly FacilitationMember[],
): string {
  const names =
    members.length === 0
      ? "no one"
      : members.map((member) => member.displayName).join(", ");
  return `${label}: ${names}.`;
}

/**
 * The words a leader reads for one post. A voice-only post names the memo.
 * A removed post names the removal instead of its old text.
 *
 * @param item - A public post or a private question.
 * @returns The text to put in the sentence.
 */
function spokenText(item: {
  readonly body: string;
  readonly voice: boolean;
  readonly deleted: boolean;
  readonly kind?: "comment" | "question";
}): string {
  if (item.deleted) {
    return item.kind === "comment"
      ? FACILITATION_MESSAGES.deletedComment
      : FACILITATION_MESSAGES.deletedQuestion;
  }
  if (item.body.trim().length === 0) {
    return FACILITATION_MESSAGES.voiceOnly;
  }
  return item.body;
}

/**
 * Public comments and questions, in the summary's order.
 *
 * @param groups - Public items grouped by starting verse.
 * @returns The public section.
 */
function publicLines(
  groups: readonly FacilitationPublicGroup[],
): readonly string[] {
  const lines = groups.flatMap((group) =>
    group.posts.map((post) => {
      const action = post.kind === "comment" ? "commented" : "asked";
      return `${formatVerseCitation(group.verseRef)}. ${post.displayName} ${action}: ${spokenText(post)}`;
    }),
  );
  if (lines.length === 0) {
    return [FACILITATION_MESSAGES.noPublicItems];
  }
  return lines;
}

/**
 * Names the verse or verses with the strongest feeling of the kind being shown.
 *
 * @param hard - True when the weight is Confused, Sad, and Angry.
 * @param named - Verses tied for that weight.
 * @returns The lead sentence.
 */
function feelingSentence(
  hard: boolean,
  named: readonly FacilitationVerse[],
): string {
  const start = feelingLead(hard);
  const first = named[0];
  if (named.length === 1 && first) {
    return `${start} on ${formatVerseCitation(first.verseRef)}: ${reactionPhrase(first.reactions)}.`;
  }
  return `${start} on ${joinCitations(named.map((verse) => verse.verseRef))}.`;
}

/**
 * @param hard - True when a Confused, Sad, or Angry reaction exists.
 * @returns The start of the lead sentence.
 */
function feelingLead(hard: boolean): string {
  return hard
    ? "The strongest confusion or hard feeling is"
    : "The strongest warm or curious response is";
}

/**
 * @param verse - A verse with reactions.
 * @returns Confused, Sad, and Angry counts.
 */
function hardCount(verse: FacilitationVerse): number {
  return countOf(verse, HARD_FEELING);
}

/**
 * @param verse - A verse with reactions.
 * @returns Happy and Curious counts.
 */
function warmCount(verse: FacilitationVerse): number {
  return countOf(verse, WARM_FEELING);
}

/**
 * @param verse - A verse with reactions.
 * @param types - Types to add.
 * @returns The sum of those totals.
 */
function countOf(
  verse: FacilitationVerse,
  types: readonly ReactionType[],
): number {
  return verse.reactions.reduce(
    (sum, reaction) =>
      types.includes(reaction.type) ? sum + reaction.count : sum,
    0,
  );
}

/**
 * Hard feeling first, then any reaction total, then verse order.
 *
 * @param left - One verse.
 * @param right - Another verse.
 * @returns A sort comparison.
 */
function compareFeeling(
  left: FacilitationVerse,
  right: FacilitationVerse,
): number {
  return (
    hardCount(right) - hardCount(left) ||
    right.reactionCount - left.reactionCount ||
    left.verseRef - right.verseRef
  );
}

/**
 * @param verse - A verse with reactions.
 * @returns A line such as `John 1:1: 2 Confused, 1 Happy.`
 */
function verseLine(verse: FacilitationVerse): string {
  return `${formatVerseCitation(verse.verseRef)}: ${reactionPhrase(verse.reactions)}.`;
}

/**
 * @param reactions - Totals on one verse.
 * @returns Counts joined in the order the summary sent.
 */
function reactionPhrase(reactions: readonly FacilitationReaction[]): string {
  return reactions
    .map((reaction) => `${reaction.count} ${reactionLabel(reaction.type)}`)
    .join(", ");
}

/**
 * @param type - A reaction type.
 * @returns The label members see, such as Confused.
 */
function reactionLabel(type: ReactionType): string {
  return REACTION_CHOICES.find((choice) => choice.type === type)?.label ?? type;
}

/**
 * @param verseRefs - Verses to name.
 * @returns Citations joined with "and".
 */
function joinCitations(verseRefs: readonly number[]): string {
  const names = verseRefs.map((verseRef) => formatVerseCitation(verseRef));
  if (names.length <= 1) {
    return names[0] ?? "";
  }
  if (names.length === 2) {
    return `${names[0]} and ${names[1]}`;
  }
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}

/**
 * @param summary - Parsed summary.
 * @returns Public questions in summary order.
 */
function publicQuestions(
  summary: FacilitationSummary,
): readonly FacilitationPost[] {
  return summary.publicItems.flatMap((group) =>
    group.posts.filter((post) => post.kind === "question"),
  );
}

/**
 * @param value - Unknown JSON.
 * @returns Whether it is a plain object.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * @param value - Unknown JSON.
 * @returns A non-negative integer, or null.
 */
function nonNegativeInteger(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    return null;
  }
  return value;
}

/**
 * @param value - Unknown JSON.
 * @returns A verse reference that exists, or null.
 */
function verseRefValue(value: unknown): number | null {
  const ref = nonNegativeInteger(value);
  if (ref === null || !isValidVerseRef(ref)) {
    return null;
  }
  return ref;
}

/**
 * @param value - Unknown JSON.
 * @returns A non-empty string, or null.
 */
function requiredText(value: unknown): string | null {
  const text = textValue(value);
  if (text === null || text.trim().length === 0) {
    return null;
  }
  return text;
}

/**
 * A string, including an empty one. Voice-only and removed posts store no text.
 *
 * @param value - Unknown JSON.
 * @returns The string, or null when the field is not text.
 */
function textValue(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  return value;
}

/**
 * @param value - Unknown JSON.
 * @returns A user id, null for a deleted account, or undefined when the field is unusable.
 */
function userIdValue(value: unknown): string | null | undefined {
  if (value === null) {
    return null;
  }
  if (typeof value === "string" && value.length > 0) {
    return value;
  }
  return undefined;
}

/**
 * @param value - The verses array.
 * @returns Parsed verses, or null.
 */
function parseVerses(value: unknown): readonly FacilitationVerse[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const verses: FacilitationVerse[] = [];
  for (const item of value) {
    const verse = parseVerse(item);
    if (!verse) {
      return null;
    }
    verses.push(verse);
  }
  return verses;
}

/**
 * @param value - One verse object.
 * @returns The verse, or null when the reaction totals are not only type and count.
 */
function parseVerse(value: unknown): FacilitationVerse | null {
  if (!isRecord(value)) {
    return null;
  }
  const verseRef = verseRefValue(value.verse_ref);
  const commentCount = nonNegativeInteger(value.comment_count);
  const questionCount = nonNegativeInteger(value.question_count);
  const reactionCount = nonNegativeInteger(value.reaction_count);
  const reactions = parseReactions(value.reactions);
  if (
    verseRef === null ||
    commentCount === null ||
    questionCount === null ||
    reactionCount === null ||
    !reactions
  ) {
    return null;
  }
  const total = reactions.reduce((sum, reaction) => sum + reaction.count, 0);
  if (total !== reactionCount) {
    return null;
  }
  return { verseRef, commentCount, questionCount, reactionCount, reactions };
}

/**
 * Rejects a total that carries a user id or any field other than type and count.
 *
 * @param value - The reactions array.
 * @returns Totals, or null.
 */
function parseReactions(
  value: unknown,
): readonly FacilitationReaction[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const seen = new Set<string>();
  const reactions: FacilitationReaction[] = [];
  for (const item of value) {
    if (!isRecord(item) || Object.keys(item).length !== 2) {
      return null;
    }
    if (!isReactionType(item.type) || seen.has(item.type)) {
      return null;
    }
    const count = nonNegativeInteger(item.count);
    if (count === null) {
      return null;
    }
    seen.add(item.type);
    reactions.push({ type: item.type, count });
  }
  return reactions;
}

/**
 * @param value - Unknown JSON.
 * @returns Whether it is one of the five reaction types.
 */
function isReactionType(value: unknown): value is ReactionType {
  return (
    typeof value === "string" &&
    REACTION_CHOICES.some((choice) => choice.type === value)
  );
}

/**
 * @param value - The public_items array.
 * @returns Groups, or null.
 */
function parsePublicItems(
  value: unknown,
): readonly FacilitationPublicGroup[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const groups: FacilitationPublicGroup[] = [];
  for (const item of value) {
    if (!isRecord(item)) {
      return null;
    }
    const verseRef = verseRefValue(item.verse_ref);
    const posts = parsePosts(item.posts);
    if (verseRef === null || !posts) {
      return null;
    }
    groups.push({ verseRef, posts });
  }
  return groups;
}

/**
 * @param value - Posts in one group.
 * @returns Posts, or null.
 */
function parsePosts(value: unknown): readonly FacilitationPost[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const posts: FacilitationPost[] = [];
  for (const item of value) {
    const post = parsePost(item);
    if (!post) {
      return null;
    }
    posts.push(post);
  }
  return posts;
}

/**
 * @param value - One public post.
 * @returns The post, or null.
 */
function parsePost(value: unknown): FacilitationPost | null {
  if (!isRecord(value)) {
    return null;
  }
  const id = requiredText(value.id);
  const body = textValue(value.body);
  const displayName = requiredText(value.display_name);
  const userId = userIdValue(value.user_id);
  const startRef = verseRefValue(value.start_ref);
  const endRef = verseRefValue(value.end_ref);
  const voice = value.voice === true;
  const deleted = value.deleted === true;
  if (
    id === null ||
    body === null ||
    displayName === null ||
    userId === undefined ||
    startRef === null ||
    endRef === null ||
    (value.kind !== "comment" && value.kind !== "question")
  ) {
    return null;
  }
  return {
    id,
    kind: value.kind,
    body,
    voice,
    deleted,
    displayName,
    userId,
    startRef,
    endRef,
  };
}

/**
 * @param value - The private_questions array.
 * @returns Questions, or null.
 */
function parsePrivateQuestions(
  value: unknown,
): readonly FacilitationPrivateQuestion[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const questions: FacilitationPrivateQuestion[] = [];
  for (const item of value) {
    if (!isRecord(item)) {
      return null;
    }
    const id = requiredText(item.id);
    const body = textValue(item.body);
    const displayName = requiredText(item.display_name);
    const userId = userIdValue(item.user_id);
    const startRef = verseRefValue(item.start_ref);
    const endRef = verseRefValue(item.end_ref);
    const voice = item.voice === true;
    const deleted = item.deleted === true;
    if (
      id === null ||
      body === null ||
      displayName === null ||
      userId === undefined ||
      startRef === null ||
      endRef === null ||
      typeof item.active !== "boolean"
    ) {
      return null;
    }
    questions.push({
      id,
      voice,
      deleted,
      body,
      displayName,
      userId,
      startRef,
      endRef,
      active: item.active,
    });
  }
  return questions;
}

/**
 * @param value - A member list.
 * @returns Members, or null.
 */
function parseMembers(value: unknown): readonly FacilitationMember[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const members: FacilitationMember[] = [];
  for (const item of value) {
    if (!isRecord(item)) {
      return null;
    }
    const userId = userIdValue(item.user_id);
    const displayName = requiredText(item.display_name);
    if (userId === undefined || userId === null || displayName === null) {
      return null;
    }
    members.push({ userId, displayName });
  }
  return members;
}
