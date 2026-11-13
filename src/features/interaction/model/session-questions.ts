import {
  isAnchorCovered,
  parseBoundedText,
  toReaderComment,
} from "./session-comments";
import type {
  CommentBodyResult,
  PassageSpan,
  ReaderComment,
  SessionComment,
} from "./session-comments";

/**
 * Messages the reader shows for questions.
 */
export const QUESTION_MESSAGES = {
  couldNotPost: "Could not post that question. Try again.",
  couldNotPublish: "Could not make that question public. Try again.",
  empty: "Write a question before posting.",
  tooLong: "That question is too long.",
  publicQuestion: "Public question",
  privateQuestion: "Private question",
  activePrivate: "Active private questions",
  makePublic: "Make public",
  commentMode: "Comment",
  questionMode: "Question",
  publicChoice: "Public",
  privateChoice: "Private",
  publicHint: "All members can see this question.",
  privateHint: "Only you and the leaders can see this question.",
  postQuestion: "Post question",
  posting: "Posting…",
} as const;

/**
 * A question row plus the author's display name, before placement.
 * Questions are posts; this adds the visibility the asker chose.
 */
export type SessionQuestion = SessionComment & {
  /** False when only the asker and the study's leaders may read it. */
  readonly isPublic: boolean;
};

/**
 * A question the reader can show.
 */
export type ReaderQuestion = ReaderComment & {
  /** False when only the asker and the study's leaders may read it. */
  readonly isPublic: boolean;
};

/**
 * Questions split into the public list, the active private list, and Unanchored.
 */
export type PlacedQuestions = {
  /** Public questions whose span a passage still covers, oldest first. */
  readonly publicAnchored: readonly ReaderQuestion[];
  /**
   * Questions under "Unanchored", oldest first.
   * Private questions appear here only while the asker is still a member.
   */
  readonly unanchored: readonly ReaderQuestion[];
  /**
   * Private questions still on a span whose asker is still a member.
   * A departed asker's private question is left out of this list.
   */
  readonly activePrivate: readonly ReaderQuestion[];
};

/**
 * One comment or question in reading order.
 */
export type PlacedPost =
  | { readonly kind: "comment"; readonly comment: ReaderComment }
  | { readonly kind: "question"; readonly question: ReaderQuestion };

/**
 * A question post or visibility change succeeded, or the screen should show this message.
 */
export type QuestionWriteResult =
  { readonly ok: true } | { readonly ok: false; readonly message: string };

/**
 * Trims a question and checks it against the database length rule.
 *
 * @param value - Text from the question field.
 * @returns The stored body, or a message to show under the field.
 */
export function parseQuestionBody(value: string): CommentBodyResult {
  return parseBoundedText(value, QUESTION_MESSAGES);
}

/**
 * True when this person may make their private question public.
 * The database rejects the reverse, and only the asker may change visibility.
 *
 * @param question - The question the reader is showing.
 * @param viewerId - Signed-in user, or null.
 * @returns Whether "Make public" is offered.
 */
export function canMakeQuestionPublic(
  question: Pick<ReaderQuestion, "isPublic" | "authorId" | "deleted">,
  viewerId: string | null,
): boolean {
  return (
    !question.isPublic &&
    !question.deleted &&
    viewerId !== null &&
    question.authorId === viewerId
  );
}

/**
 * Splits questions into the public list, the active private list, and Unanchored.
 * Membership is unknown while `memberIds` is null: only the viewer's own private
 * questions stay, so another person's question is not shown before the filter
 * can drop an asker who has left. A tombstone stays so its replies remain.
 * The viewer is treated as a current member.
 *
 * @param passages - Ranges currently on the session.
 * @param questions - Questions the caller can read.
 * @param memberIds - Current member ids, or null while that list is loading.
 * @param viewerId - Signed-in user, or null.
 * @returns The three lists, oldest first.
 */
export function placeQuestions(
  passages: readonly PassageSpan[],
  questions: readonly SessionQuestion[],
  memberIds: readonly string[] | null,
  viewerId: string | null,
): PlacedQuestions {
  const members =
    memberIds === null
      ? null
      : new Set(viewerId === null ? memberIds : [...memberIds, viewerId]);
  const publicAnchored: ReaderQuestion[] = [];
  const unanchored: ReaderQuestion[] = [];
  const activePrivate: ReaderQuestion[] = [];

  for (const question of sortQuestions(questions)) {
    if (!showsQuestion(question, members, viewerId)) {
      continue;
    }
    const readerQuestion = toReaderQuestion(question);
    if (!isAnchorCovered(passages, question.anchor)) {
      unanchored.push(readerQuestion);
      continue;
    }
    if (question.isPublic) {
      publicAnchored.push(readerQuestion);
    } else {
      activePrivate.push(readerQuestion);
    }
  }

  return { publicAnchored, unanchored, activePrivate };
}

/**
 * Comments and questions that end on one verse, oldest first.
 *
 * @param comments - Anchored comments.
 * @param questions - Anchored public questions.
 * @param verseRef - Verse the span ends in.
 * @returns The posts to show after that verse.
 */
export function postsEndingAt(
  comments: readonly ReaderComment[],
  questions: readonly ReaderQuestion[],
  verseRef: number,
): readonly PlacedPost[] {
  return mergePosts(
    comments.filter((comment) => comment.anchor.endRef === verseRef),
    questions.filter((question) => question.anchor.endRef === verseRef),
  );
}

/**
 * Unanchored comments and questions, oldest first.
 *
 * @param comments - Comments under "Unanchored".
 * @param questions - Questions under "Unanchored".
 * @returns Both lists as one reading order.
 */
export function mergeUnanchoredPosts(
  comments: readonly ReaderComment[],
  questions: readonly ReaderQuestion[],
): readonly PlacedPost[] {
  return mergePosts(comments, questions);
}

/**
 * True when the reader should show this question.
 * A live private question is shown only while its asker is still a member.
 * While membership is loading, only the viewer's own private question is shown.
 * A tombstone stays so its replies remain. Public questions stay either way.
 *
 * @param question - A stored question.
 * @param memberIds - Current members, or null while that list is loading.
 * @param viewerId - Signed-in user, or null.
 * @returns Whether the reader shows this question.
 */
function showsQuestion(
  question: SessionQuestion,
  memberIds: ReadonlySet<string> | null,
  viewerId: string | null,
): boolean {
  if (question.isPublic || question.deleted) {
    return true;
  }
  if (memberIds === null) {
    return viewerId !== null && question.authorId === viewerId;
  }
  return question.authorId !== null && memberIds.has(question.authorId);
}

/**
 * Adds the author label and keeps the visibility the asker chose.
 *
 * @param question - A stored question.
 * @returns The same question with a display label.
 */
function toReaderQuestion(question: SessionQuestion): ReaderQuestion {
  return { ...toReaderComment(question), isPublic: question.isPublic };
}

/**
 * Oldest first, then id, so equal timestamps stay stable.
 *
 * @param questions - Questions to order.
 * @returns A new array. The input is left unchanged.
 */
function sortQuestions(
  questions: readonly SessionQuestion[],
): readonly SessionQuestion[] {
  return [...questions].sort(compareCreated);
}

/**
 * One reading order for comments and questions.
 *
 * @param comments - Comments to include.
 * @param questions - Questions to include.
 * @returns Both kinds, oldest first.
 */
function mergePosts(
  comments: readonly ReaderComment[],
  questions: readonly ReaderQuestion[],
): readonly PlacedPost[] {
  const posts: PlacedPost[] = [
    ...comments.map((comment) => ({ kind: "comment" as const, comment })),
    ...questions.map((question) => ({ kind: "question" as const, question })),
  ];
  return posts.sort((left, right) =>
    compareCreated(postStamp(left), postStamp(right)),
  );
}

/**
 * The id and time a placed post is ordered by.
 *
 * @param post - A comment or question in the merged list.
 * @returns The fields `compareCreated` reads.
 */
function postStamp(post: PlacedPost): {
  readonly id: string;
  readonly createdAt: string;
} {
  return post.kind === "comment" ? post.comment : post.question;
}

/**
 * Oldest first, then id.
 *
 * @param left - One post.
 * @param right - Another post.
 * @returns A negative number when `left` comes first.
 */
function compareCreated(
  left: { readonly id: string; readonly createdAt: string },
  right: { readonly id: string; readonly createdAt: string },
): number {
  if (left.createdAt !== right.createdAt) {
    return left.createdAt < right.createdAt ? -1 : 1;
  }
  return left.id < right.id ? -1 : 1;
}
