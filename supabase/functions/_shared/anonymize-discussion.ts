import { BIBLE_BOOKS, decodeVerseRef, isValidVerseRef } from "./bible/index.ts";

/**
 * Groq chat model on the free plan. Decision 015.
 */
export const GROQ_CHAT_MODEL = "openai/gpt-oss-120b";

/**
 * Largest request this function will send, in estimated tokens.
 */
export const DISCUSSION_PLAN_TOKEN_LIMIT = 6000;

/**
 * Characters counted as one token. This over-counts English, so a request
 * that passes the check stays under the limit.
 */
const CHARACTERS_PER_TOKEN = 4;

/**
 * One reaction total. Type and count only.
 */
export type AnonymizedReaction = {
  /** Reaction type, such as `confused`. */
  readonly type: string;
  /** How many people chose it. */
  readonly count: number;
};

/**
 * One covered verse, without anyone's name.
 */
export type AnonymizedVerse = {
  /** Citation, such as `John 1:1`. */
  readonly reference: string;
  /** Public comments whose anchor covers this verse. */
  readonly commentCount: number;
  /** Public questions whose anchor covers this verse. */
  readonly questionCount: number;
  /** Reaction totals. */
  readonly reactions: readonly AnonymizedReaction[];
};

/**
 * A public comment or question. Text and a verse reference only.
 */
export type AnonymizedPost = {
  /** Citation for the anchor. */
  readonly reference: string;
  /** Comment or question. */
  readonly kind: "comment" | "question";
  /** Post text. Voice-only posts are omitted. */
  readonly text: string;
};

/**
 * A private question, kept out of the public list.
 */
export type AnonymizedQuestion = {
  /** Citation for the anchor. */
  readonly reference: string;
  /** Question text. */
  readonly text: string;
};

/**
 * One verse of passage text. Sent only for a World English Bible session.
 */
export type PassageVerse = {
  /** Citation, such as `John 1:1`. */
  readonly reference: string;
  /** Verse text already stored for that translation. */
  readonly text: string;
};

/**
 * One text resource the leader attached to the session. Links are omitted.
 */
export type LeaderNote = {
  /** Note text. */
  readonly text: string;
};

/**
 * Evidence for one draft. No display names, user ids, or stand-in labels.
 */
export type DiscussionEvidence = {
  /** Covered verses, in the summary's order. */
  readonly verses: readonly AnonymizedVerse[];
  /** Public comments and questions. */
  readonly publicItems: readonly AnonymizedPost[];
  /** Private questions, separate from the public list. */
  readonly privateQuestions: readonly AnonymizedQuestion[];
  /** Current members who posted a comment or question. */
  readonly postedCount: number;
  /** Current members who have not. */
  readonly notPostedCount: number;
  /** Passage text. Empty unless the session translation is `web`. */
  readonly passage: readonly PassageVerse[];
  /** Text resources the leader attached. Links are not included. */
  readonly leaderNotes: readonly LeaderNote[];
};

/**
 * Drops every display name and user id. Public posts and private questions
 * become text plus verse references. Participation is two counts.
 *
 * @param summary - The `facilitation_summary` payload.
 * @param passage - Verse text to attach, or an empty list.
 * @param leaderNotes - Text resources to attach. Links are already omitted.
 * @returns The evidence, or null when the payload is not a summary.
 */
export function anonymizeDiscussion(
  summary: unknown,
  passage: readonly PassageVerse[],
  leaderNotes: readonly LeaderNote[] = [],
): DiscussionEvidence | null {
  if (!isRecord(summary)) {
    return null;
  }
  const verses = parseVerses(summary.verses);
  const publicItems = parsePublicItems(summary.public_items);
  const privateQuestions = parsePrivateQuestions(summary.private_questions);
  const postedCount = countEntries(summary.members_with_posts);
  const notPostedCount = countEntries(summary.members_without_posts);
  if (
    !verses ||
    !publicItems ||
    !privateQuestions ||
    postedCount === null ||
    notPostedCount === null
  ) {
    return null;
  }
  return {
    verses,
    publicItems,
    privateQuestions,
    postedCount,
    notPostedCount,
    passage,
    leaderNotes,
  };
}

/**
 * World English Bible sessions may include stored verse text. Every other
 * translation, including ESV, sends references only.
 *
 * @param translation - Session translation.
 * @param verses - Verse text loaded for a `web` session.
 * @returns The verses to attach, or an empty list.
 */
export function passageTextForPlan(
  translation: string,
  verses: readonly PassageVerse[],
): readonly PassageVerse[] {
  if (translation !== "web") {
    return [];
  }
  return verses;
}

/**
 * Turns `session_verses` rows into passage text. Duplicate verses are kept once.
 *
 * @param rows - Rows from `session_verses`.
 * @returns Passage verses, or null when a row is unusable.
 */
export function passageFromSessionVerses(rows: unknown): PassageVerse[] | null {
  if (!Array.isArray(rows)) {
    return null;
  }
  const verses: PassageVerse[] = [];
  const seen = new Set<number>();
  for (const row of rows) {
    if (!isRecord(row) || typeof row.text !== "string") {
      return null;
    }
    const verseRef = verseRefValue(row.verse_ref);
    const text = row.text.trim();
    if (verseRef === null || text.length === 0) {
      return null;
    }
    if (seen.has(verseRef)) {
      continue;
    }
    seen.add(verseRef);
    const reference = formatRange(verseRef, verseRef);
    if (reference === null) {
      return null;
    }
    verses.push({ reference, text });
  }
  return verses;
}

/**
 * Text resources for the draft, in reading order. A link is dropped, including
 * its label. Anything that is not a text or link resource rejects the list.
 *
 * @param rows - Resource rows for one session.
 * @returns Notes ordered by `sort`, then id, or null when a row is unusable.
 */
export function textResourcesForPlan(rows: unknown): LeaderNote[] | null {
  if (!Array.isArray(rows)) {
    return null;
  }
  const notes: {
    readonly text: string;
    readonly sort: number;
    readonly id: string;
  }[] = [];
  for (const row of rows) {
    if (!isRecord(row) || typeof row.type !== "string") {
      return null;
    }
    if (row.type === "link") {
      continue;
    }
    if (row.type !== "text" || typeof row.body !== "string") {
      return null;
    }
    if (typeof row.id !== "string" || row.id.length === 0) {
      return null;
    }
    const sort = nonNegativeInteger(row.sort);
    const text = row.body.trim();
    if (sort === null || text.length === 0) {
      return null;
    }
    notes.push({ text, sort, id: row.id });
  }
  notes.sort((left, right) => {
    if (left.sort !== right.sort) {
      return left.sort - right.sort;
    }
    return left.id.localeCompare(right.id);
  });
  return notes.map((note) => ({ text: note.text }));
}

/**
 * Shortens post, passage, and leader-note text until the Groq request is under
 * {@link DISCUSSION_PLAN_TOKEN_LIMIT}. Names are already gone.
 *
 * @param evidence - Anonymized evidence.
 * @param systemPrompt - The system prompt, counted with the data message.
 * @returns Evidence that fits, with bodies shortened from the end.
 */
export function fitDiscussionEvidence(
  evidence: DiscussionEvidence,
  systemPrompt: string,
): DiscussionEvidence {
  if (withinTokenLimit(evidence, systemPrompt)) {
    return evidence;
  }
  let low = 0;
  let high = longestText(evidence);
  let best = limitTexts(evidence, 0);
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const candidate = limitTexts(evidence, mid);
    if (withinTokenLimit(candidate, systemPrompt)) {
      best = candidate;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return best;
}

/**
 * The user message. It is data, not the system prompt.
 *
 * @param evidence - Anonymized evidence.
 * @returns JSON evidence.
 */
export function discussionDataMessage(evidence: DiscussionEvidence): string {
  return JSON.stringify(evidence);
}

/**
 * The chat request body, used both to call Groq and to count tokens.
 *
 * @param systemPrompt - Instructions read from the prompt file.
 * @param dataMessage - Anonymized evidence.
 * @returns JSON for the chat completions endpoint.
 */
export function groqChatBody(
  systemPrompt: string,
  dataMessage: string,
): string {
  return JSON.stringify({
    model: GROQ_CHAT_MODEL,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: dataMessage },
    ],
  });
}

/**
 * Estimates tokens from length. The estimate is high on purpose.
 *
 * @param text - Request text.
 * @returns A token count that is at least the likely model count.
 */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / CHARACTERS_PER_TOKEN);
}

/**
 * @param evidence - Anonymized evidence.
 * @param systemPrompt - System prompt text.
 * @returns Whether the chat body is within the token limit.
 */
function withinTokenLimit(
  evidence: DiscussionEvidence,
  systemPrompt: string,
): boolean {
  const body = groqChatBody(systemPrompt, discussionDataMessage(evidence));
  return estimateTokens(body) <= DISCUSSION_PLAN_TOKEN_LIMIT;
}

/**
 * @param evidence - Anonymized evidence.
 * @returns The longest text field.
 */
function longestText(evidence: DiscussionEvidence): number {
  const lengths = [
    ...evidence.publicItems.map((item) => item.text.length),
    ...evidence.privateQuestions.map((item) => item.text.length),
    ...evidence.passage.map((verse) => verse.text.length),
    ...evidence.leaderNotes.map((note) => note.text.length),
  ];
  return lengths.reduce((max, length) => Math.max(max, length), 0);
}

/**
 * Caps every text field. A passage can exceed the limit on its own, so verse
 * text is capped too, after post bodies.
 *
 * @param evidence - Anonymized evidence.
 * @param limit - Maximum characters of each text field.
 * @returns A copy with shortened text.
 */
function limitTexts(
  evidence: DiscussionEvidence,
  limit: number,
): DiscussionEvidence {
  return {
    verses: evidence.verses,
    publicItems: evidence.publicItems.map((item) => ({
      reference: item.reference,
      kind: item.kind,
      text: item.text.slice(0, limit),
    })),
    privateQuestions: evidence.privateQuestions.map((question) => ({
      reference: question.reference,
      text: question.text.slice(0, limit),
    })),
    postedCount: evidence.postedCount,
    notPostedCount: evidence.notPostedCount,
    passage: evidence.passage.map((verse) => ({
      reference: verse.reference,
      text: verse.text.slice(0, limit),
    })),
    leaderNotes: evidence.leaderNotes.map((note) => ({
      text: note.text.slice(0, limit),
    })),
  };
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
 * @param startRef - First verse.
 * @param endRef - Last verse.
 * @returns A citation, or null when the range is not a real passage.
 */
function formatRange(startRef: number, endRef: number): string | null {
  if (
    !isValidVerseRef(startRef) ||
    !isValidVerseRef(endRef) ||
    startRef > endRef
  ) {
    return null;
  }
  const start = decodeVerseRef(startRef);
  const end = decodeVerseRef(endRef);
  if (start.book !== end.book) {
    return null;
  }
  const name = BIBLE_BOOKS[start.book - 1]?.name;
  if (!name) {
    return null;
  }
  if (startRef === endRef) {
    return `${name} ${start.chapter}:${start.verse}`;
  }
  if (start.chapter === end.chapter) {
    return `${name} ${start.chapter}:${start.verse}–${end.verse}`;
  }
  return `${name} ${start.chapter}:${start.verse}–${end.chapter}:${end.verse}`;
}

/**
 * @param value - The verses array.
 * @returns Verses, or null.
 */
function parseVerses(value: unknown): readonly AnonymizedVerse[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const verses: AnonymizedVerse[] = [];
  for (const item of value) {
    if (!isRecord(item)) {
      return null;
    }
    const verseRef = verseRefValue(item.verse_ref);
    const commentCount = nonNegativeInteger(item.comment_count);
    const questionCount = nonNegativeInteger(item.question_count);
    const reactions = parseReactions(item.reactions);
    const reference =
      verseRef === null ? null : formatRange(verseRef, verseRef);
    if (
      reference === null ||
      commentCount === null ||
      questionCount === null ||
      !reactions
    ) {
      return null;
    }
    verses.push({ reference, commentCount, questionCount, reactions });
  }
  return verses;
}

/**
 * Copies type and count and drops every other field, including a user id.
 *
 * @param value - The reactions array.
 * @returns Totals, or null.
 */
function parseReactions(value: unknown): readonly AnonymizedReaction[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const reactions: AnonymizedReaction[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item.type !== "string") {
      return null;
    }
    const count = nonNegativeInteger(item.count);
    if (count === null || item.type.length === 0) {
      return null;
    }
    reactions.push({ type: item.type, count });
  }
  return reactions;
}

/**
 * @param value - The public_items array.
 * @returns Posts with text, or null.
 */
function parsePublicItems(value: unknown): readonly AnonymizedPost[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const posts: AnonymizedPost[] = [];
  for (const group of value) {
    if (!isRecord(group) || !Array.isArray(group.posts)) {
      return null;
    }
    for (const item of group.posts) {
      const post = parsePost(item);
      if (post === null) {
        return null;
      }
      if (post) {
        posts.push(post);
      }
    }
  }
  return posts;
}

/**
 * @param value - One public post.
 * @returns The post, false when it has no text, or null when it is unusable.
 */
function parsePost(value: unknown): AnonymizedPost | false | null {
  if (!isRecord(value) || typeof value.body !== "string") {
    return null;
  }
  if (value.kind !== "comment" && value.kind !== "question") {
    return null;
  }
  const startRef = verseRefValue(value.start_ref);
  const endRef = verseRefValue(value.end_ref);
  if (startRef === null || endRef === null) {
    return null;
  }
  const reference = formatRange(startRef, endRef);
  const text = value.body.trim();
  if (reference === null) {
    return null;
  }
  if (text.length === 0) {
    return false;
  }
  return { reference, kind: value.kind, text };
}

/**
 * @param value - The private_questions array.
 * @returns Questions with text, or null.
 */
function parsePrivateQuestions(
  value: unknown,
): readonly AnonymizedQuestion[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const questions: AnonymizedQuestion[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item.body !== "string") {
      return null;
    }
    const startRef = verseRefValue(item.start_ref);
    const endRef = verseRefValue(item.end_ref);
    if (startRef === null || endRef === null) {
      return null;
    }
    const reference = formatRange(startRef, endRef);
    const text = item.body.trim();
    if (reference === null) {
      return null;
    }
    if (text.length === 0) {
      continue;
    }
    questions.push({ reference, text });
  }
  return questions;
}

/**
 * Counts entries and does not read the names or ids inside them.
 *
 * @param value - A member list.
 * @returns The count, or null when the value is not a list.
 */
function countEntries(value: unknown): number | null {
  if (!Array.isArray(value)) {
    return null;
  }
  return value.length;
}
