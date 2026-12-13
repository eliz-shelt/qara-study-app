import { encodeVerseRef } from "../../../src/lib/bible";
import {
  assembleSessionReader,
  formatPassageCitation,
  sessionActions,
  formatPassageReading,
  formatVerseCitation,
  nextSort,
  publishErrorMessage,
  sessionPath,
  translationName,
  WEB_SCRIPTURE_NOTICE,
  type SessionReaderSource,
} from "../../../src/features/sessions/model/session-reader";

const STUDY_ID = "study-1";
const SESSION_ID = "session-1";

/**
 * Encodes John 1:verse.
 *
 * @param verse - Verse number in John 1.
 * @returns The encoded reference.
 */
function john(verse: number): number {
  return encodeVerseRef({ book: 43, chapter: 1, verse });
}

/**
 * A reader source with one empty passage.
 *
 * @param overrides - Fields that replace the defaults.
 * @returns A source the assembler can accept.
 */
function source(
  overrides: Partial<SessionReaderSource> = {},
): SessionReaderSource {
  return {
    studyId: STUDY_ID,
    session: {
      id: SESSION_ID,
      study_id: STUDY_ID,
      title: "John 1",
      meeting_at: null,
      status: "published",
      translation: "web",
    },
    passages: [
      {
        id: "passage-1",
        sort: 0,
        start_ref: john(1),
        end_ref: john(5),
      },
    ],
    verses: [1, 2, 3, 4, 5].map((verse) => ({
      passage_id: "passage-1",
      verse_ref: john(verse),
      text: `Verse ${verse}`,
    })),
    footnotes: [],
    resources: [],
    ...overrides,
  };
}

describe("formatVerseCitation", () => {
  it("names a verse", () => {
    expect(formatVerseCitation(john(1))).toBe("John 1:1");
    expect(
      formatVerseCitation(encodeVerseRef({ book: 19, chapter: 23, verse: 1 })),
    ).toBe("Psalms 23:1");
  });
});

describe("formatPassageCitation", () => {
  it("formats a verse, a chapter range, and a cross-chapter range", () => {
    expect(formatPassageCitation(john(1), john(1))).toBe("John 1:1");
    expect(formatPassageCitation(john(1), john(5))).toBe("John 1:1–5");
    expect(
      formatPassageCitation(
        encodeVerseRef({ book: 43, chapter: 1, verse: 50 }),
        encodeVerseRef({ book: 43, chapter: 2, verse: 2 }),
      ),
    ).toBe("John 1:50–2:2");
  });
});

describe("formatPassageReading", () => {
  it("puts a superscript verse number in front of each verse", () => {
    expect(
      formatPassageReading([
        { verseRef: john(1), text: "In the beginning was the Word." },
        { verseRef: john(2), text: "The same was in the beginning with God." },
      ]),
    ).toBe(
      "¹ In the beginning was the Word. ² The same was in the beginning with God.",
    );
  });

  it("keeps a trailing break when the next verse is present and trims it when the verse ends the passage", () => {
    const first = {
      verseRef: john(1),
      text: "In the beginning was the Word.\n\n",
    };
    const second = {
      verseRef: john(2),
      text: "The same was in the beginning with God.",
    };

    expect(formatPassageReading([first, second])).toBe(
      "¹ In the beginning was the Word.\n\n² The same was in the beginning with God.",
    );
    expect(formatPassageReading([first])).toBe(
      "¹ In the beginning was the Word.",
    );
    expect(
      formatPassageReading([
        {
          verseRef: john(1),
          text: "Yahweh is my shepherd;\nI shall lack nothing.\n\n",
        },
      ]),
    ).toBe("¹ Yahweh is my shepherd;\nI shall lack nothing.");
  });

  it("starts a new chapter on its own line", () => {
    expect(
      formatPassageReading([
        {
          verseRef: encodeVerseRef({ book: 43, chapter: 1, verse: 51 }),
          text: "You will see greater things than these!",
        },
        {
          verseRef: encodeVerseRef({ book: 43, chapter: 2, verse: 1 }),
          text: "The third day, there was a wedding in Cana of Galilee.",
        },
      ]),
    ).toBe(
      "⁵¹ You will see greater things than these!\n\n2 ¹ The third day, there was a wedding in Cana of Galilee.",
    );
  });
});

describe("sessionActions", () => {
  it("puts Show interactions above Prepare discussion and Edit for a leader", () => {
    expect(sessionActions({ isLeader: true, status: "published" })).toEqual([
      "interactions",
      "prepare",
      "edit",
    ]);
  });

  it("gives a member only Show interactions", () => {
    expect(sessionActions({ isLeader: false, status: "published" })).toEqual([
      "interactions",
    ]);
  });

  it("lets a leader edit a draft and hides interaction controls", () => {
    expect(sessionActions({ isLeader: true, status: "draft" })).toEqual([
      "edit",
    ]);
    expect(sessionActions({ isLeader: false, status: "draft" })).toEqual([]);
  });
});

describe("translationName", () => {
  it("uses the name a reader needs beside the passage", () => {
    expect(translationName("web")).toBe("World English Bible");
    expect(translationName("esv")).toBe("ESV");
  });
});

describe("assembleSessionReader", () => {
  it("keeps verses in order and shows the World English Bible notice", () => {
    const reader = assembleSessionReader(
      source({
        verses: [
          { passage_id: "passage-1", verse_ref: john(5), text: "last" },
          { passage_id: "passage-1", verse_ref: john(1), text: "first" },
        ],
      }),
    );

    expect(reader?.notice).toBe(WEB_SCRIPTURE_NOTICE);
    expect(reader?.passages[0]?.label).toBe("John 1:1–5");
    expect(reader?.passages[0]?.startRef).toBe(john(1));
    expect(reader?.passages[0]?.endRef).toBe(john(5));
    expect(reader?.passages[0]?.verses.map((verse) => verse.text)).toEqual([
      "first",
      "last",
    ]);
    expect(reader?.passages[0]?.verses[0]?.citation).toBe("John 1:1");
  });

  it("puts a footnote on the passage that covers it, even when that verse has no text", () => {
    const luke = encodeVerseRef({ book: 42, chapter: 17, verse: 36 });
    const reader = assembleSessionReader(
      source({
        passages: [
          {
            id: "passage-luke",
            sort: 0,
            start_ref: luke,
            end_ref: luke,
          },
        ],
        verses: [],
        footnotes: [
          {
            passage_id: "passage-luke",
            verse_ref: luke,
            body: "Some translations include Luke 17:36.",
          },
        ],
      }),
    );

    expect(reader?.passages[0]?.verses).toEqual([]);
    expect(reader?.passages[0]?.footnotes).toEqual([
      {
        verseRef: luke,
        body: "Some translations include Luke 17:36.",
      },
    ]);
  });

  it("orders passages and resources by sort, then id", () => {
    const reader = assembleSessionReader(
      source({
        passages: [
          { id: "b", sort: 1, start_ref: john(2), end_ref: john(2) },
          { id: "a", sort: 0, start_ref: john(1), end_ref: john(1) },
        ],
        resources: [
          { id: "r2", type: "text", body: "Second", url: null, sort: 1 },
          {
            id: "r1",
            type: "link",
            body: null,
            url: "https://example.com",
            sort: 0,
          },
        ],
      }),
    );

    expect(reader?.passages.map((passage) => passage.id)).toEqual(["a", "b"]);
    expect(reader?.resources.map((resource) => resource.id)).toEqual([
      "r1",
      "r2",
    ]);
  });

  it("omits the notice for an ESV session", () => {
    const reader = assembleSessionReader(
      source({
        session: {
          id: SESSION_ID,
          study_id: STUDY_ID,
          title: "John 1",
          meeting_at: null,
          status: "draft",
          translation: "esv",
        },
      }),
    );
    expect(reader?.notice).toBeNull();
    expect(reader?.status).toBe("draft");
  });

  it("returns null for another study, a blank title, or an unknown resource type", () => {
    expect(assembleSessionReader(source({ studyId: "other" }))).toBeNull();
    expect(
      assembleSessionReader(
        source({
          session: {
            id: SESSION_ID,
            study_id: STUDY_ID,
            title: "  ",
            meeting_at: null,
            status: "published",
            translation: "web",
          },
        }),
      ),
    ).toBeNull();
    expect(
      assembleSessionReader(
        source({
          resources: [
            { id: "r1", type: "audio", body: "No", url: null, sort: 0 },
          ],
        }),
      ),
    ).toBeNull();
  });
});

describe("sessionPath", () => {
  it("builds the reader path", () => {
    expect(sessionPath("study-1", "session-1")).toBe(
      "/studies/study-1/sessions/session-1",
    );
  });
});

describe("nextSort", () => {
  it("starts at 0 and then follows the largest sort", () => {
    expect(nextSort([])).toBe(0);
    expect(nextSort([0, 2, 1])).toBe(3);
  });
});

describe("publishErrorMessage", () => {
  it("hides a missing session and keeps other failures generic", () => {
    expect(publishErrorMessage({ message: "session_not_found" })).toBe(
      "This session is not available.",
    );
    expect(publishErrorMessage({ message: "permission denied" })).toBe(
      "Could not publish this session. Try again.",
    );
  });
});
