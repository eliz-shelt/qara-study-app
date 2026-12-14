import { encodeVerseRef } from "../../../src/lib/bible";
import {
  DRAFT_SESSION_MESSAGES,
  draftSaveFormMessage,
  knownPassageErrorMessage,
  characterCount,
  limitNoteInput,
  NOTE_INPUT_MAX_LENGTH,
  noteLengthCounter,
  parseDraftSession,
  parseResource,
  parseSessionDetails,
  RESOURCE_BODY_MAX_LENGTH,
  SESSION_TITLE_MAX_LENGTH,
  toAddPassageArgs,
  toResourceInsert,
  toSessionInsert,
  type DraftSessionFormInput,
} from "../../../src/features/sessions/model/draft-session";
import { PASSAGE_CITATION_MESSAGES } from "../../../src/features/sessions/model/passage-citation";

const JOHN_1_1 = encodeVerseRef({ book: 43, chapter: 1, verse: 1 });
const JOHN_1_5 = encodeVerseRef({ book: 43, chapter: 1, verse: 5 });

/**
 * A form that passes validation.
 */
function validInput(
  overrides: Partial<DraftSessionFormInput> = {},
): DraftSessionFormInput {
  return {
    title: "  John 1  ",
    meetingDate: "",
    meetingTime: "",
    passages: ["John 1:1-5"],
    resources: [{ type: "text", body: "  What stands out?  ", url: "" }],
    ...overrides,
  };
}

describe("parseSessionDetails", () => {
  it("accepts a title with no meeting", () => {
    const parsed = parseSessionDetails({
      title: " John 1 ",
      meetingDate: "",
      meetingTime: "",
    });
    expect(parsed).toEqual({
      ok: true,
      value: { title: "John 1", meetingAt: null },
    });
  });

  it("rejects a title without a meeting time", () => {
    const parsed = parseSessionDetails({
      title: "John 1",
      meetingDate: "2026-11-16",
      meetingTime: "",
    });
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(parsed.fieldErrors.meetingTime).toBe(
        DRAFT_SESSION_MESSAGES.meetingTimeRequired,
      );
    }
  });
});

describe("parseDraftSession", () => {
  it("trims the title and note and leaves the meeting blank", () => {
    const parsed = parseDraftSession(validInput());
    expect(parsed).toEqual({
      ok: true,
      value: {
        title: "John 1",
        meetingAt: null,
        passages: [{ startRef: JOHN_1_1, endRef: JOHN_1_5 }],
        resources: [{ type: "text", body: "What stands out?", url: null }],
      },
    });
  });

  it("stores a local meeting time", () => {
    const parsed = parseDraftSession(
      validInput({ meetingDate: "2026-11-15", meetingTime: "19:30" }),
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) {
      return;
    }
    const meeting = new Date(parsed.value.meetingAt ?? "");
    expect(meeting.getFullYear()).toBe(2026);
    expect(meeting.getMonth()).toBe(10);
    expect(meeting.getDate()).toBe(15);
    expect(meeting.getHours()).toBe(19);
    expect(meeting.getMinutes()).toBe(30);
  });

  it("requires both meeting fields or neither", () => {
    expect(
      parseDraftSession(validInput({ meetingDate: "2026-11-15" })).ok,
    ).toBe(false);
    const dateOnly = parseDraftSession(
      validInput({ meetingDate: "2026-11-15" }),
    );
    const timeOnly = parseDraftSession(validInput({ meetingTime: "19:30" }));
    expect(dateOnly.ok).toBe(false);
    expect(timeOnly.ok).toBe(false);
    if (!dateOnly.ok && !timeOnly.ok) {
      expect(dateOnly.fieldErrors.meetingTime).toBe(
        DRAFT_SESSION_MESSAGES.meetingTimeRequired,
      );
      expect(timeOnly.fieldErrors.meetingDate).toBe(
        DRAFT_SESSION_MESSAGES.meetingDateRequired,
      );
    }
  });

  it("rejects an impossible date and an impossible time", () => {
    const date = parseDraftSession(
      validInput({ meetingDate: "2026-02-31", meetingTime: "19:30" }),
    );
    const time = parseDraftSession(
      validInput({ meetingDate: "2026-11-15", meetingTime: "24:00" }),
    );
    expect(date.ok).toBe(false);
    expect(time.ok).toBe(false);
    if (!date.ok && !time.ok) {
      expect(date.fieldErrors.meetingDate).toBe(
        DRAFT_SESSION_MESSAGES.meetingDateInvalid,
      );
      expect(time.fieldErrors.meetingTime).toBe(
        DRAFT_SESSION_MESSAGES.meetingTimeInvalid,
      );
    }
  });

  it("accepts a whole chapter and a verse range together", () => {
    const parsed = parseDraftSession(
      validInput({
        title: "Test Session",
        meetingDate: "2026-11-14",
        meetingTime: "19:00",
        passages: [
          "Ecclesiastes 3",
          "Psalm 23",
          "Proverbs 11:4-7",
          "Romans 8:38-39",
        ],
        resources: [
          { type: "text", body: "This is a sample session.", url: "" },
        ],
      }),
    );
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.passages).toHaveLength(4);
      expect(parsed.value.meetingAt).not.toBeNull();
    }
  });

  it("asks the leader to fix a passage the form could not read", () => {
    const parsed = parseDraftSession(validInput({ passages: ["Nope"] }));
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(parsed.formMessage).toBe(DRAFT_SESSION_MESSAGES.checkPassages);
      expect(parsed.passageErrors).toEqual([PASSAGE_CITATION_MESSAGES.shape]);
    }
  });

  it("rejects a blank or over-long title", () => {
    const blank = parseDraftSession(validInput({ title: "   " }));
    const long = parseDraftSession(
      validInput({ title: "a".repeat(SESSION_TITLE_MAX_LENGTH + 1) }),
    );
    expect(blank.ok).toBe(false);
    expect(long.ok).toBe(false);
    if (!blank.ok && !long.ok) {
      expect(blank.fieldErrors.title).toBe(
        DRAFT_SESSION_MESSAGES.titleRequired,
      );
      expect(long.fieldErrors.title).toBe(DRAFT_SESSION_MESSAGES.titleTooLong);
    }
  });

  it("reports a passage error without dropping the title error", () => {
    const parsed = parseDraftSession(
      validInput({ title: " ", passages: ["John 1:52"] }),
    );
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(parsed.fieldErrors.title).toBe(
        DRAFT_SESSION_MESSAGES.titleRequired,
      );
      expect(parsed.passageErrors).toEqual([
        PASSAGE_CITATION_MESSAGES.verseDoesNotExist,
      ]);
    }
  });

  it("requires a passage", () => {
    const noPassage = parseDraftSession(validInput({ passages: [] }));
    expect(noPassage.ok).toBe(false);
    if (!noPassage.ok) {
      expect(noPassage.formMessage).toBe(
        DRAFT_SESSION_MESSAGES.passageRequired,
      );
    }
  });

  it("saves a draft with no resources", () => {
    const parsed = parseDraftSession(validInput({ resources: [] }));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.resources).toEqual([]);
    }
  });

  it("skips blank resource rows and keeps filled ones", () => {
    const parsed = parseDraftSession(
      validInput({
        resources: [
          { type: "text", body: "  ", url: "" },
          { type: "link", body: "", url: " " },
          { type: "text", body: "Read slowly.", url: "" },
          { type: "text", body: "", url: "https://left.over/from-link" },
        ],
      }),
    );
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.resources).toEqual([
        { type: "text", body: "Read slowly.", url: null },
      ]);
    }
  });

  it("still rejects a link with a label but no URL", () => {
    const parsed = parseDraftSession(
      validInput({
        resources: [{ type: "link", body: "Commentary", url: "" }],
      }),
    );
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(parsed.resourceErrors[0]).toBeDefined();
    }
  });

  it("keeps a link label optional and rejects a note that is blank", () => {
    const link = parseDraftSession(
      validInput({
        resources: [
          { type: "link", body: "  ", url: " https://example.com/john " },
        ],
      }),
    );
    const note = parseResource({ type: "text", body: "  ", url: "" });
    expect(link).toEqual({
      ok: true,
      value: {
        title: "John 1",
        meetingAt: null,
        passages: [{ startRef: JOHN_1_1, endRef: JOHN_1_5 }],
        resources: [
          { type: "link", body: null, url: "https://example.com/john" },
        ],
      },
    });
    expect(note).toEqual({
      ok: false,
      error: { field: "body", message: DRAFT_SESSION_MESSAGES.noteRequired },
    });
  });

  it("adds https when a link has no protocol", () => {
    const parsed = parseDraftSession(
      validInput({
        resources: [{ type: "link", body: "", url: " worldenglish.bible " }],
      }),
    );
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.resources).toEqual([
        { type: "link", body: null, url: "https://worldenglish.bible" },
      ]);
    }
  });

  it("keeps http and https as typed", () => {
    const secure = parseDraftSession(
      validInput({
        resources: [
          { type: "link", body: "", url: "https://example.com/john" },
        ],
      }),
    );
    const plain = parseDraftSession(
      validInput({
        resources: [{ type: "link", body: "", url: "http://example.com" }],
      }),
    );
    expect(secure.ok).toBe(true);
    expect(plain.ok).toBe(true);
    if (secure.ok && plain.ok) {
      expect(secure.value.resources[0]?.url).toBe("https://example.com/john");
      expect(plain.value.resources[0]?.url).toBe("http://example.com");
    }
  });

  it("rejects a link that is not http or is too long", () => {
    const bad = parseDraftSession(
      validInput({
        resources: [{ type: "link", body: "", url: "ftp://example.com" }],
      }),
    );
    const long = parseDraftSession(
      validInput({
        resources: [
          {
            type: "text",
            body: "a".repeat(RESOURCE_BODY_MAX_LENGTH + 1),
            url: "",
          },
        ],
      }),
    );
    expect(bad.ok).toBe(false);
    expect(long.ok).toBe(false);
    if (!bad.ok && !long.ok) {
      expect(bad.resourceErrors[0]?.field).toBe("url");
      expect(long.resourceErrors[0]?.message).toBe(
        DRAFT_SESSION_MESSAGES.noteTooLong,
      );
    }
  });
});

describe("draft save payloads", () => {
  it("inserts a session without status or translation", () => {
    const insert = toSessionInsert("study-1", {
      title: "John 1",
      meetingAt: null,
    });
    expect(insert).toEqual({
      study_id: "study-1",
      title: "John 1",
      meeting_at: null,
    });
    expect(Object.keys(insert).sort()).toEqual([
      "meeting_at",
      "study_id",
      "title",
    ]);
  });

  it("maps passages and resources in form order", () => {
    expect(
      toAddPassageArgs("session-1", { startRef: JOHN_1_1, endRef: JOHN_1_5 }),
    ).toEqual({
      session_id: "session-1",
      start_ref: JOHN_1_1,
      end_ref: JOHN_1_5,
    });
    expect(
      toResourceInsert(
        "session-1",
        { type: "text", body: "What stands out?", url: null },
        1,
      ),
    ).toEqual({
      session_id: "session-1",
      type: "text",
      body: "What stands out?",
      url: null,
      sort: 1,
    });
  });
});

describe("knownPassageErrorMessage", () => {
  it("explains the named passage failures and hides anything else", () => {
    expect(
      knownPassageErrorMessage({ message: "verse_not_found", code: "P0002" }),
    ).toBe(DRAFT_SESSION_MESSAGES.verseNotFound);
    expect(
      knownPassageErrorMessage({ message: "invalid_input", code: "22023" }),
    ).toBe(PASSAGE_CITATION_MESSAGES.verseDoesNotExist);
    expect(
      knownPassageErrorMessage({
        message: "translation_unavailable",
        code: "0A000",
      }),
    ).toBe(DRAFT_SESSION_MESSAGES.translationUnavailable);
    expect(
      knownPassageErrorMessage({
        message: "session_not_found",
        code: "P0002",
      }),
    ).toBe(DRAFT_SESSION_MESSAGES.sessionNotFound);
    expect(
      knownPassageErrorMessage({ message: "permission denied", code: "42501" }),
    ).toBeNull();
  });
});

describe("draftSaveFormMessage", () => {
  it("says the draft was saved when the session row exists", () => {
    expect(
      draftSaveFormMessage({
        ok: false,
        fieldErrors: {},
        passageErrors: [],
        resourceErrors: [],
        formMessage: DRAFT_SESSION_MESSAGES.couldNotAddPassage,
        sessionId: "session-1",
      }),
    ).toBe(
      `${DRAFT_SESSION_MESSAGES.draftSaved} ${DRAFT_SESSION_MESSAGES.couldNotAddPassage}`,
    );
  });

  it("returns the form message alone when nothing was saved", () => {
    expect(
      draftSaveFormMessage({
        ok: false,
        fieldErrors: {},
        passageErrors: [],
        resourceErrors: [],
        formMessage: DRAFT_SESSION_MESSAGES.couldNotSave,
      }),
    ).toBe(DRAFT_SESSION_MESSAGES.couldNotSave);
  });
});

describe("characterCount", () => {
  it("counts an emoji as one character, like Postgres char_length", () => {
    expect(characterCount("👍")).toBe(1);
    expect(characterCount("Amen 🙏")).toBe(6);
  });

  it("counts an empty string as zero", () => {
    expect(characterCount("")).toBe(0);
  });
});

describe("limitNoteInput", () => {
  it("keeps text at or under the input cap", () => {
    const atCap = "a".repeat(NOTE_INPUT_MAX_LENGTH);
    expect(limitNoteInput(atCap)).toBe(atCap);
  });

  it("cuts text past the input cap", () => {
    expect(limitNoteInput("a".repeat(NOTE_INPUT_MAX_LENGTH + 10))).toBe(
      "a".repeat(NOTE_INPUT_MAX_LENGTH),
    );
  });

  it("counts emoji as one character and never splits one", () => {
    const emoji = "🙏".repeat(NOTE_INPUT_MAX_LENGTH + 1);
    const limited = limitNoteInput(emoji);
    expect(characterCount(limited)).toBe(NOTE_INPUT_MAX_LENGTH);
    expect(limited).toBe("🙏".repeat(NOTE_INPUT_MAX_LENGTH));
  });
});

describe("noteLengthCounter", () => {
  it("starts at zero for an empty note", () => {
    expect(noteLengthCounter("")).toEqual({ text: "0/4000", overLimit: false });
  });

  it("counts up as the leader types", () => {
    expect(noteLengthCounter("P").text).toBe("1/4000");
    expect(noteLengthCounter("Pray first.").text).toBe("11/4000");
  });

  it("counts the trimmed text", () => {
    expect(noteLengthCounter("  Pray first.  ").text).toBe("11/4000");
    expect(noteLengthCounter("   ").text).toBe("0/4000");
  });

  it("counts an emoji as one and returns to zero when it is removed", () => {
    expect(noteLengthCounter("🙏").text).toBe("1/4000");
    expect(noteLengthCounter("").text).toBe("0/4000");
  });

  it("is not over the limit at exactly the limit", () => {
    expect(noteLengthCounter("a".repeat(RESOURCE_BODY_MAX_LENGTH))).toEqual({
      text: "4000/4000",
      overLimit: false,
    });
  });

  it("is over the limit one character past it", () => {
    expect(noteLengthCounter("a".repeat(RESOURCE_BODY_MAX_LENGTH + 1))).toEqual(
      {
        text: "4001/4000",
        overLimit: true,
      },
    );
  });
});

describe("note length validation", () => {
  it("accepts a note of the maximum length made of emoji", () => {
    const parsed = parseResource({
      type: "text",
      body: "🙏".repeat(RESOURCE_BODY_MAX_LENGTH),
      url: "",
    });
    expect(parsed.ok).toBe(true);
  });

  it("rejects a note one character over the limit", () => {
    const parsed = parseResource({
      type: "text",
      body: "🙏".repeat(RESOURCE_BODY_MAX_LENGTH + 1),
      url: "",
    });
    expect(parsed).toEqual({
      ok: false,
      error: { field: "body", message: DRAFT_SESSION_MESSAGES.noteTooLong },
    });
  });
});
