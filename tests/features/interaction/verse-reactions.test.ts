import { encodeVerseRef } from "../../../src/lib/bible";
import {
  countsForVerse,
  OWN_REACTION_COLUMNS,
  parseOwnReactions,
  parseReactionCounts,
  planReactionWrites,
  reactionButtonLabel,
  reactionTargets,
  REACTION_CHOICES,
  toggleVerseSelection,
} from "../../../src/features/interaction/model/verse-reactions";

const JOHN_1_1 = encodeVerseRef({ book: 43, chapter: 1, verse: 1 });
const JOHN_1_2 = encodeVerseRef({ book: 43, chapter: 1, verse: 2 });
const JOHN_1_3 = encodeVerseRef({ book: 43, chapter: 1, verse: 3 });

const HAPPY = REACTION_CHOICES[0];

describe("REACTION_CHOICES", () => {
  it("names the five types from the spec, with Happy instead of Love", () => {
    expect(REACTION_CHOICES.map((choice) => choice.label)).toEqual([
      "Happy",
      "Sad",
      "Angry",
      "Confused",
      "Curious",
    ]);
    expect(REACTION_CHOICES.map((choice) => choice.type)).toEqual([
      "happy",
      "sad",
      "angry",
      "confused",
      "curious",
    ]);
    expect(OWN_REACTION_COLUMNS.split(", ")).toEqual(["verse_ref", "type"]);
  });
});

describe("parseReactionCounts", () => {
  it("keeps verse, type, and count, and drops any other field", () => {
    const row = {
      verse_ref: JOHN_1_1,
      type: "happy",
      count: 2,
      user_id: "member-2",
    };
    const parsed = parseReactionCounts([row]);
    expect(parsed).toEqual([{ verseRef: JOHN_1_1, type: "happy", count: 2 }]);
    expect(JSON.stringify(parsed)).not.toContain("member-2");
  });

  it("rejects an unknown type and a count below 1", () => {
    expect(
      parseReactionCounts([{ verse_ref: JOHN_1_1, type: "love", count: 1 }]),
    ).toBeNull();
    expect(
      parseReactionCounts([{ verse_ref: JOHN_1_1, type: "happy", count: 0 }]),
    ).toBeNull();
  });

  it("accepts a count that arrived as text", () => {
    expect(
      parseReactionCounts([
        { verse_ref: JOHN_1_1, type: "confused", count: "4" },
      ]),
    ).toEqual([{ verseRef: JOHN_1_1, type: "confused", count: 4 }]);
  });
});

describe("parseOwnReactions", () => {
  it("keeps the caller's type and rejects a repeated verse", () => {
    expect(parseOwnReactions([{ verse_ref: JOHN_1_1, type: "happy" }])).toEqual(
      [{ verseRef: JOHN_1_1, type: "happy" }],
    );
    expect(
      parseOwnReactions([
        { verse_ref: JOHN_1_1, type: "happy" },
        { verse_ref: JOHN_1_1, type: "sad" },
      ]),
    ).toBeNull();
  });
});

describe("reactionButtonLabel", () => {
  it("shows the count as a number and leaves a zero off the label", () => {
    expect(reactionButtonLabel(HAPPY, 2)).toBe("🙂 Happy 2");
    expect(reactionButtonLabel(HAPPY, 0)).toBe("🙂 Happy");
    expect(reactionButtonLabel(HAPPY, 2)).not.toContain("you");
  });
});

describe("countsForVerse", () => {
  it("is zero for a type nobody used", () => {
    expect(
      countsForVerse(JOHN_1_1, [
        { verseRef: JOHN_1_1, type: "happy", count: 2 },
      ]),
    ).toEqual({
      happy: 2,
      sad: 0,
      angry: 0,
      confused: 0,
      curious: 0,
    });
  });
});

describe("verse selection", () => {
  it("toggles a verse and keeps the selection in order", () => {
    const selected = toggleVerseSelection(
      toggleVerseSelection([], JOHN_1_3),
      JOHN_1_1,
    );
    expect(selected).toEqual([JOHN_1_1, JOHN_1_3]);
    expect(toggleVerseSelection(selected, JOHN_1_3)).toEqual([JOHN_1_1]);
  });

  it("applies one type to every selected verse, and one verse otherwise", () => {
    const selected = [JOHN_1_1, JOHN_1_3];
    expect(reactionTargets(selected, JOHN_1_1)).toEqual(selected);
    expect(reactionTargets(selected, JOHN_1_2)).toEqual([JOHN_1_2]);
    expect(reactionTargets([JOHN_1_1], JOHN_1_1)).toEqual([JOHN_1_1]);
  });
});

describe("planReactionWrites", () => {
  it("changes one verse, and clears it when that type is chosen again", () => {
    expect(
      planReactionWrites(
        [JOHN_1_1],
        [{ verseRef: JOHN_1_1, type: "happy" }],
        "confused",
      ),
    ).toEqual([{ verseRef: JOHN_1_1, type: "confused" }]);
    expect(
      planReactionWrites(
        [JOHN_1_1],
        [{ verseRef: JOHN_1_1, type: "happy" }],
        "happy",
      ),
    ).toEqual([{ verseRef: JOHN_1_1, type: null }]);
  });

  it("sets the same type on each selected verse", () => {
    expect(
      planReactionWrites(
        [JOHN_1_1, JOHN_1_2],
        [{ verseRef: JOHN_1_1, type: "sad" }],
        "happy",
      ),
    ).toEqual([
      { verseRef: JOHN_1_1, type: "happy" },
      { verseRef: JOHN_1_2, type: "happy" },
    ]);
  });

  it("clears every selected verse when each one already has the chosen type", () => {
    expect(
      planReactionWrites(
        [JOHN_1_1, JOHN_1_2],
        [
          { verseRef: JOHN_1_1, type: "happy" },
          { verseRef: JOHN_1_2, type: "happy" },
        ],
        "happy",
      ),
    ).toEqual([
      { verseRef: JOHN_1_1, type: null },
      { verseRef: JOHN_1_2, type: null },
    ]);
  });
});
