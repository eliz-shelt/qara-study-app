/**
 * The five reactions, in display order. Happy replaces the earlier "Love" label.
 */
export const REACTION_CHOICES = [
  { type: "happy", label: "Happy", emoticon: "🙂" },
  { type: "sad", label: "Sad", emoticon: "😢" },
  { type: "angry", label: "Angry", emoticon: "😠" },
  { type: "confused", label: "Confused", emoticon: "😕" },
  { type: "curious", label: "Curious", emoticon: "🤔" },
] as const;

/**
 * One of the five reaction types in `spec.md` §7.4.
 */
export type ReactionType = (typeof REACTION_CHOICES)[number]["type"];

/**
 * A labeled reaction and the emoticon shown beside that label.
 */
export type ReactionChoice = (typeof REACTION_CHOICES)[number];

/**
 * Columns read from `reactions`. The caller's own rows are enough to highlight
 * a choice, and `user_id` is left out so a response cannot name anyone.
 */
export const OWN_REACTION_COLUMNS = "verse_ref, type";

/**
 * Messages the reader shows for reactions.
 */
export const REACTION_MESSAGES = {
  couldNotLoad: "Could not load reactions. Try again.",
  couldNotSave: "Could not save that reaction. Try again.",
  loading: "Loading reactions…",
  selectHint:
    "Choose a reaction on a verse. Select more than one verse to use the same reaction on each.",
  multiVerse: "Choosing a reaction sets it on every selected verse.",
  selectVerse: "Select verse",
  selectedVerse: "Selected",
} as const;

/**
 * How many people used one type on one verse. No user id.
 */
export type ReactionCount = {
  /** Verse the count belongs to. */
  readonly verseRef: number;
  /** Reaction being counted. */
  readonly type: ReactionType;
  /** Number of rows of this type on this verse. */
  readonly count: number;
};

/**
 * The signed-in member's reaction on one verse.
 */
export type OwnReaction = {
  /** Verse the member reacted to. */
  readonly verseRef: number;
  /** The member's current type. */
  readonly type: ReactionType;
};

/**
 * Counts of every type on one verse. A missing type is zero.
 */
export type ReactionTotals = Record<ReactionType, number>;

/**
 * One change to the caller's reaction on a verse. A null type clears it.
 */
export type VerseReactionWrite = {
  /** Verse to change. */
  readonly verseRef: number;
  /** The type to store, or null to clear the caller's reaction. */
  readonly type: ReactionType | null;
};

/**
 * Whether a reaction write was saved.
 */
export type ReactionWriteResult =
  { readonly ok: true } | { readonly ok: false; readonly message: string };

/**
 * A reaction request failed. The message is safe to show on screen.
 */
export class ReactionsRequestError extends Error {
  /**
   * Creates the error with a user-facing message.
   *
   * @param message - Text the screen can show.
   */
  constructor(message: string) {
    super(message);
    this.name = "ReactionsRequestError";
  }
}

/**
 * True when `value` is one of the five reaction types.
 *
 * @param value - Text from a row or a control.
 * @returns Whether the value can be stored.
 */
export function isReactionType(value: string): value is ReactionType {
  return REACTION_CHOICES.some((choice) => choice.type === value);
}

/**
 * Turns count rows into the model. An unknown type or a count below 1 rejects
 * the whole payload.
 *
 * @param rows - Rows from `reaction_counts`.
 * @returns The counts, or null when a row is not usable.
 */
export function parseReactionCounts(
  rows: readonly {
    readonly verse_ref: number;
    readonly type: string;
    readonly count: number | string;
  }[],
): ReactionCount[] | null {
  const merged = new Map<string, ReactionCount>();
  for (const row of rows) {
    if (!isReactionType(row.type)) {
      return null;
    }
    const count = readCount(row.count);
    if (count === null) {
      return null;
    }
    const key = `${row.verse_ref}:${row.type}`;
    const previous = merged.get(key);
    merged.set(key, {
      verseRef: row.verse_ref,
      type: row.type,
      count: (previous?.count ?? 0) + count,
    });
  }
  return [...merged.values()];
}

/**
 * Turns the caller's reaction rows into the model.
 *
 * @param rows - Rows selected from `reactions` for the signed-in member.
 * @returns Those reactions, or null when a type is unknown or a verse repeats.
 */
export function parseOwnReactions(
  rows: readonly { readonly verse_ref: number; readonly type: string }[],
): OwnReaction[] | null {
  const seen = new Set<number>();
  const own: OwnReaction[] = [];
  for (const row of rows) {
    if (!isReactionType(row.type) || seen.has(row.verse_ref)) {
      return null;
    }
    seen.add(row.verse_ref);
    own.push({ verseRef: row.verse_ref, type: row.type });
  }
  return own;
}

/**
 * Totals for one verse. Types with no row are zero.
 *
 * @param verseRef - Verse being shown.
 * @param counts - Counts for the whole session.
 * @returns One number per type.
 */
export function countsForVerse(
  verseRef: number,
  counts: readonly ReactionCount[],
): ReactionTotals {
  const totals = emptyTotals();
  for (const row of counts) {
    if (row.verseRef === verseRef) {
      totals[row.type] += row.count;
    }
  }
  return totals;
}

/**
 * The caller's type on one verse.
 *
 * @param verseRef - Verse being shown.
 * @param own - The caller's reactions.
 * @returns That type, or null when the caller has not reacted.
 */
export function ownReactionType(
  verseRef: number,
  own: readonly OwnReaction[],
): ReactionType | null {
  return own.find((row) => row.verseRef === verseRef)?.type ?? null;
}

/**
 * The visible label for one reaction control. A positive count is the number
 * alone, with no name attached.
 *
 * @param choice - The type, its label, and its emoticon.
 * @param count - How many reactions of this type the verse has.
 * @returns The button text.
 */
export function reactionButtonLabel(
  choice: ReactionChoice,
  count: number,
): string {
  if (count > 0) {
    return `${choice.emoticon} ${choice.label} ${count}`;
  }
  return `${choice.emoticon} ${choice.label}`;
}

/**
 * Adds or removes a verse from the multi-verse selection.
 *
 * @param selected - Verse refs already selected.
 * @param verseRef - Verse the member toggled.
 * @returns The next selection, in verse order.
 */
export function toggleVerseSelection(
  selected: readonly number[],
  verseRef: number,
): number[] {
  const next = selected.includes(verseRef)
    ? selected.filter((ref) => ref !== verseRef)
    : [...selected, verseRef];
  return [...next].sort((left, right) => left - right);
}

/**
 * Verses a tap should change. A verse inside a multi-verse selection changes
 * every selected verse. Any other tap changes that verse alone.
 *
 * @param selected - Verse refs the member has selected.
 * @param verseRef - Verse whose reaction control was used.
 * @returns The verses to write, in verse order.
 */
export function reactionTargets(
  selected: readonly number[],
  verseRef: number,
): number[] {
  if (selected.length > 1 && selected.includes(verseRef)) {
    return [...selected].sort((left, right) => left - right);
  }
  return [verseRef];
}

/**
 * The writes for one chosen type. When every target already has that type,
 * each write clears it. Otherwise every target is set to that type.
 *
 * @param targets - Verses to change.
 * @param own - The caller's current reactions.
 * @param chosen - Type the member picked.
 * @returns One write per target.
 */
export function planReactionWrites(
  targets: readonly number[],
  own: readonly OwnReaction[],
  chosen: ReactionType,
): VerseReactionWrite[] {
  const ownType = new Map(own.map((row) => [row.verseRef, row.type]));
  const clearAll = targets.every(
    (verseRef) => ownType.get(verseRef) === chosen,
  );
  return targets.map((verseRef) => ({
    verseRef,
    type: clearAll ? null : chosen,
  }));
}

/**
 * A positive whole number, or null.
 *
 * @param value - A count from `reaction_counts`.
 * @returns The count, or null when it cannot be shown.
 */
function readCount(value: number | string): number | null {
  const count = typeof value === "string" ? Number(value) : value;
  if (!Number.isInteger(count) || count < 1) {
    return null;
  }
  return count;
}

/**
 * A zero for each reaction type.
 *
 * @returns Totals with every type at zero.
 */
function emptyTotals(): ReactionTotals {
  return {
    happy: 0,
    sad: 0,
    angry: 0,
    confused: 0,
    curious: 0,
  };
}
