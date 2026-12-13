import { BIBLE_BOOKS, decodeVerseRef } from "../../../lib/bible";
import { studyPath } from "../../studies/model/study-membership";
import { isSessionStatus } from "./study-sessions";
import type { SessionStatus } from "./study-sessions";

/**
 * Shown with the verses of a World English Bible session.
 */
export const WEB_SCRIPTURE_NOTICE =
  "Scripture quotations are from the World English Bible. Public domain.";

/**
 * Messages the reader and the published-session editor show.
 */
export const SESSION_READER_MESSAGES = {
  couldNotLoad: "Could not load this session. Try again.",
  unavailable: "This session is not available.",
  couldNotPublish: "Could not publish this session. Try again.",
  couldNotAddPassage: "Could not add that passage. Try again.",
  couldNotRemovePassage: "Could not remove that passage. Try again.",
  couldNotSaveResource: "Could not save that resource. Try again.",
  couldNotRemoveResource: "Could not remove that resource. Try again.",
  couldNotOpenLink: "Could not open that link.",
  couldNotSaveDetails: "Could not save this session. Try again.",
} as const;

/**
 * A session the reader can show, or the reason it cannot.
 */
export type SessionEditResult =
  { readonly ok: true } | { readonly ok: false; readonly message: string };

/**
 * One verse in reading order.
 */
export type ReaderVerse = {
  /** Encoded verse reference. */
  readonly verseRef: number;
  /** Citation such as `John 1:1`. */
  readonly citation: string;
  /** Verse text for this session's translation. */
  readonly text: string;
};

/**
 * A footnote attached to the passage that covers its verse.
 */
export type ReaderFootnote = {
  /** Encoded verse reference the footnote names. */
  readonly verseRef: number;
  /** Sentence the reader shows, such as a missing-verse note. */
  readonly body: string;
};

/**
 * One passage with its verses and footnotes, in reading order.
 */
export type ReaderPassage = {
  /** Passage id. */
  readonly id: string;
  /** Citation for the whole range, such as `John 1:1–5`. */
  readonly label: string;
  /** First verse the passage covers, including a verse with no stored text. */
  readonly startRef: number;
  /** Last verse the passage covers. */
  readonly endRef: number;
  /** Verses in canonical order. */
  readonly verses: readonly ReaderVerse[];
  /** Footnotes for verses this passage covers, in canonical order. */
  readonly footnotes: readonly ReaderFootnote[];
};

/**
 * A member-visible note or link.
 */
export type ReaderResource = {
  /** Resource id. */
  readonly id: string;
  /** Note or link. */
  readonly type: "text" | "link";
  /** Note text, link label, or null when a link has no label. */
  readonly body: string | null;
  /** Link URL, or null for a note. */
  readonly url: string | null;
  /** Position in the session, starting at 0. */
  readonly sort: number;
};

/**
 * Everything the reader shows for one session.
 */
export type SessionReader = {
  /** Session id. */
  readonly id: string;
  /** Study that owns the session. */
  readonly studyId: string;
  /** Session title. */
  readonly title: string;
  /** Draft or published. */
  readonly status: SessionStatus;
  /** World English Bible or ESV. */
  readonly translation: "web" | "esv";
  /** Meeting time as an ISO timestamp, or null. */
  readonly meetingAt: string | null;
  /** Attribution for this translation, or null when this step has none. */
  readonly notice: string | null;
  /** Passages in leader order. */
  readonly passages: readonly ReaderPassage[];
  /** Resources in leader order. */
  readonly resources: readonly ReaderResource[];
};

/**
 * Rows the reader assembles. Field names match the database.
 */
export type SessionReaderSource = {
  /** Study id from the route. A session from another study is not shown. */
  readonly studyId: string;
  /** The session row. */
  readonly session: {
    /** Session id. */
    readonly id: string;
    /** Study that owns the session. */
    readonly study_id: string;
    /** Session title. */
    readonly title: string;
    /** Meeting time, or null. */
    readonly meeting_at: string | null;
    /** Status text. */
    readonly status: string;
    /** Translation text. */
    readonly translation: string;
  };
  /** Passage rows. */
  readonly passages: readonly SessionPassageSource[];
  /** Verse rows from `session_verses`. */
  readonly verses: readonly SessionVerseSource[];
  /** Footnote rows from `session_footnotes`. */
  readonly footnotes: readonly SessionFootnoteSource[];
  /** Resource rows. */
  readonly resources: readonly SessionResourceSource[];
};

/**
 * One passage row before it is grouped with its verses.
 */
export type SessionPassageSource = {
  /** Passage id. */
  readonly id: string;
  /** Leader order. */
  readonly sort: number;
  /** First verse. */
  readonly start_ref: number;
  /** Last verse. */
  readonly end_ref: number;
};

/**
 * One verse row from `session_verses`.
 */
export type SessionVerseSource = {
  /** Passage that covers this verse. */
  readonly passage_id: string;
  /** Encoded verse reference. */
  readonly verse_ref: number;
  /** Verse text. */
  readonly text: string;
};

/**
 * One footnote row from `session_footnotes`.
 */
export type SessionFootnoteSource = {
  /** Passage that covers this verse. */
  readonly passage_id: string;
  /** Encoded verse reference. */
  readonly verse_ref: number;
  /** Footnote sentence. */
  readonly body: string;
};

/**
 * One resource row before validation.
 */
export type SessionResourceSource = {
  /** Resource id. */
  readonly id: string;
  /** Type text. */
  readonly type: string;
  /** Note text or link label. */
  readonly body: string | null;
  /** Link URL. */
  readonly url: string | null;
  /** Leader order. */
  readonly sort: number;
};

const TRANSLATIONS = ["web", "esv"] as const;

/**
 * A translation the reader knows.
 */
type SessionTranslation = (typeof TRANSLATIONS)[number];

/**
 * Path of one session reader.
 *
 * @param studyId - Study that owns the session.
 * @param sessionId - Session to open.
 * @returns The `/studies/<studyId>/sessions/<sessionId>` path.
 */
export function sessionPath(studyId: string, sessionId: string): string {
  return `${studyPath(studyId)}/sessions/${sessionId}`;
}

const TRANSLATION_NAMES: Record<SessionReader["translation"], string> = {
  web: "World English Bible",
  esv: "ESV",
};

/**
 * The translation name a reader sees beside the passage.
 *
 * @param translation - The session's stored translation.
 * @returns World English Bible or ESV.
 */
export function translationName(
  translation: SessionReader["translation"],
): string {
  return TRANSLATION_NAMES[translation];
}

/**
 * Formats one verse, such as `John 1:1`.
 *
 * @param verseRef - Encoded verse reference.
 * @returns The book name with chapter and verse.
 */
export function formatVerseCitation(verseRef: number): string {
  const parts = decodeVerseRef(verseRef);
  return `${bookName(parts.book)} ${parts.chapter}:${parts.verse}`;
}

/**
 * Formats a passage range, such as `John 1:1–5` or `John 1:50–2:2`.
 *
 * @param startRef - First verse.
 * @param endRef - Last verse.
 * @returns The citation for the whole range.
 */
export function formatPassageCitation(
  startRef: number,
  endRef: number,
): string {
  if (startRef === endRef) {
    return formatVerseCitation(startRef);
  }

  const start = decodeVerseRef(startRef);
  const end = decodeVerseRef(endRef);
  const name = bookName(start.book);
  if (start.chapter === end.chapter) {
    return `${name} ${start.chapter}:${start.verse}–${end.verse}`;
  }
  return `${name} ${start.chapter}:${start.verse}–${end.chapter}:${end.verse}`;
}

const SUPERSCRIPT_DIGITS = ["⁰", "¹", "²", "³", "⁴", "⁵", "⁶", "⁷", "⁸", "⁹"];

/**
 * Writes a verse number with superscript digits, such as `¹²`.
 *
 * @param value - Verse number.
 * @returns The number in superscript digits.
 */
export function superscriptVerseNumber(value: number): string {
  return String(value)
    .split("")
    .map((digit) => SUPERSCRIPT_DIGITS[Number(digit)] ?? digit)
    .join("");
}

/**
 * Joins a passage into one reading, with a superscript verse number
 * before each verse. A break stored at the end of a verse stays in the
 * reading only when another verse follows it; trimming the whole passage
 * removes a break at the end. A new chapter starts on its own line.
 *
 * @param verses - Verses in canonical order.
 * @returns The passage as continuous text, or an empty string when there are no verses.
 */
export function formatPassageReading(
  verses: readonly { readonly verseRef: number; readonly text: string }[],
): string {
  let previousChapter: number | null = null;
  let reading = "";
  for (const verse of verses) {
    const parts = decodeVerseRef(verse.verseRef);
    const numeral = superscriptVerseNumber(parts.verse);
    let piece = `${numeral} ${verse.text}`;
    if (previousChapter === null) {
      reading = piece;
    } else if (parts.chapter !== previousChapter) {
      piece = `${parts.chapter} ${piece}`;
      reading = /\s$/u.test(reading)
        ? `${reading}${piece}`
        : `${reading}\n\n${piece}`;
    } else if (/\s$/u.test(reading)) {
      reading = `${reading}${piece}`;
    } else {
      reading = `${reading} ${piece}`;
    }
    previousChapter = parts.chapter;
  }
  return reading.trim();
}

/**
 * The next `sort` value after the ones already stored.
 *
 * @param sorts - Sort values on the session's rows.
 * @returns One past the largest sort, or 0 when there are no rows.
 */
export function nextSort(sorts: readonly number[]): number {
  let max = -1;
  for (const sort of sorts) {
    if (sort > max) {
      max = sort;
    }
  }
  return max + 1;
}

/**
 * Groups verses and footnotes under their passages.
 * Returns null when the session belongs to another study, or a field is not one the reader can show.
 *
 * @param source - Session, passage, verse, footnote, and resource rows.
 * @returns The reader model, or null when the rows cannot be shown.
 */
export function assembleSessionReader(
  source: SessionReaderSource,
): SessionReader | null {
  const session = source.session;
  if (
    session.study_id !== source.studyId ||
    session.id.length === 0 ||
    session.title.trim().length === 0 ||
    !isSessionStatus(session.status) ||
    !isSessionTranslation(session.translation)
  ) {
    return null;
  }

  const resources: ReaderResource[] = [];
  for (const resource of sortByPosition(source.resources)) {
    const readerResource = toReaderResource(resource);
    if (!readerResource) {
      return null;
    }
    resources.push(readerResource);
  }

  return {
    id: session.id,
    studyId: session.study_id,
    title: session.title.trim(),
    status: session.status,
    translation: session.translation,
    meetingAt: session.meeting_at,
    notice: session.translation === "web" ? WEB_SCRIPTURE_NOTICE : null,
    passages: sortByPosition(source.passages).map((passage) =>
      toReaderPassage(passage, source.verses, source.footnotes),
    ),
    resources,
  };
}

/**
 * Maps a publish failure the reader can explain.
 * Other database text stays off the screen.
 *
 * @param error - The PostgREST error, or null.
 * @returns The message the publish button shows.
 */
export function publishErrorMessage(
  error: { readonly message: string } | null,
): string {
  if (error?.message.includes("session_not_found")) {
    return SESSION_READER_MESSAGES.unavailable;
  }
  return SESSION_READER_MESSAGES.couldNotPublish;
}

/**
 * Controls under the session title, in the order the reader shows them.
 * Show interactions is first on a published session. Prepare discussion and
 * Edit follow it for a leader. A draft offers Edit only, because the group
 * cannot respond until the session is published.
 */
export type SessionActionId = "interactions" | "prepare" | "edit";

/**
 * Which controls belong under the session title.
 *
 * @param input.isLeader - True when the caller leads this study.
 * @param input.status - Draft or published.
 * @returns Actions in display order.
 */
export function sessionActions(input: {
  readonly isLeader: boolean;
  readonly status: SessionStatus;
}): readonly SessionActionId[] {
  if (input.status === "published") {
    const actions: SessionActionId[] = ["interactions"];
    if (input.isLeader) {
      actions.push("prepare", "edit");
    }
    return actions;
  }
  if (input.isLeader) {
    return ["edit"];
  }
  return [];
}

/**
 * Book name for an encoded book number.
 *
 * @param bookNumber - Canon position, Genesis = 1.
 * @returns The Protestant book name, or `Unknown` when the number is not a book.
 */
function bookName(bookNumber: number): string {
  return (
    BIBLE_BOOKS.find((book) => book.number === bookNumber)?.name ?? "Unknown"
  );
}

/**
 * True when `value` is a translation the reader knows.
 *
 * @param value - Translation text from the database.
 * @returns Whether the value is `web` or `esv`.
 */
function isSessionTranslation(value: string): value is SessionTranslation {
  return (TRANSLATIONS as readonly string[]).includes(value);
}

/**
 * Orders rows by `sort`, then id, matching the database read order.
 *
 * @param rows - Passage or resource rows.
 * @returns A new array. The input is left unchanged.
 */
function sortByPosition<
  T extends { readonly sort: number; readonly id: string },
>(rows: readonly T[]): readonly T[] {
  return [...rows].sort((left, right) => {
    if (left.sort !== right.sort) {
      return left.sort - right.sort;
    }
    return left.id.localeCompare(right.id);
  });
}

/**
 * Builds one passage with the verses and footnotes that name it.
 *
 * @param passage - Passage row.
 * @param verses - Every verse returned for the session.
 * @param footnotes - Every footnote returned for the session.
 * @returns The passage in reading order.
 */
function toReaderPassage(
  passage: SessionPassageSource,
  verses: readonly SessionVerseSource[],
  footnotes: readonly SessionFootnoteSource[],
): ReaderPassage {
  const passageVerses = verses
    .filter((verse) => verse.passage_id === passage.id)
    .sort((left, right) => left.verse_ref - right.verse_ref)
    .map((verse): ReaderVerse => ({
      verseRef: verse.verse_ref,
      citation: formatVerseCitation(verse.verse_ref),
      text: verse.text,
    }));
  const passageFootnotes = footnotes
    .filter((footnote) => footnote.passage_id === passage.id)
    .sort((left, right) => left.verse_ref - right.verse_ref)
    .map((footnote): ReaderFootnote => ({
      verseRef: footnote.verse_ref,
      body: footnote.body,
    }));

  return {
    id: passage.id,
    label: formatPassageCitation(passage.start_ref, passage.end_ref),
    startRef: passage.start_ref,
    endRef: passage.end_ref,
    verses: passageVerses,
    footnotes: passageFootnotes,
  };
}

/**
 * Builds a resource the reader can show.
 *
 * @param resource - Resource row.
 * @returns The resource, or null when its type is unknown.
 */
function toReaderResource(
  resource: SessionResourceSource,
): ReaderResource | null {
  if (resource.type !== "text" && resource.type !== "link") {
    return null;
  }
  return {
    id: resource.id,
    type: resource.type,
    body: resource.body,
    url: resource.url,
    sort: resource.sort,
  };
}
