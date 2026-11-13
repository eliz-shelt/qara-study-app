import {
  formatVoiceDuration,
  isAcceptableRecording,
  isStoredVoicePath,
  keptRecordingDuration,
  MAX_VOICE_BYTES,
  mayRecordVoice,
  newVoiceOwnerId,
  parseDiscussionContent,
  shouldRestartVoicePlayback,
  shouldStopRecording,
  VOICE_MAX_DURATION_MS,
  VOICE_MESSAGES,
  voiceObjectPath,
  voiceRecordingOffer,
} from "../../../src/features/interaction/model/voice-memo";
import type { VoiceRecording } from "../../../src/features/interaction/model/voice-memo";
import { COMMENT_MESSAGES } from "../../../src/features/interaction/model/session-comments";

const STUDY = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const SESSION = "11111111-2222-4333-8444-555555555555";
const OWNER = "0a0a0a0a-0000-4000-8000-000000000101";

const MESSAGES = {
  empty: COMMENT_MESSAGES.empty,
  tooLong: COMMENT_MESSAGES.tooLong,
};

/**
 * A short take the content rule can accept.
 *
 * @param overrides - Fields that replace the defaults.
 * @returns A recording.
 */
function recording(overrides: Partial<VoiceRecording> = {}): VoiceRecording {
  return {
    bytes: Uint8Array.from([1, 2, 3]),
    durationMillis: 1_000,
    ...overrides,
  };
}

describe("voiceRecordingOffer", () => {
  it("records on native and on a browser that supports audio/mp4", () => {
    expect(voiceRecordingOffer("native", false)).toEqual({ kind: "record" });
    expect(voiceRecordingOffer("web", true)).toEqual({ kind: "record" });
  });

  it("hides the recorder and names the fallback when audio/mp4 is unsupported", () => {
    expect(voiceRecordingOffer("web", false)).toEqual({
      kind: "text-only",
      message: VOICE_MESSAGES.unavailable,
    });
  });
});

describe("mayRecordVoice", () => {
  const today = new Date("2026-11-13T00:00:00Z");

  it("hides the recorder for a teen and until the birthdate is known", () => {
    expect(mayRecordVoice("2011-03-15", today)).toBe(false);
    expect(mayRecordVoice("2008-11-14", today)).toBe(false);
    expect(mayRecordVoice(null, today)).toBe(false);
    expect(mayRecordVoice("  ", today)).toBe(false);
    expect(mayRecordVoice("not-a-date", today)).toBe(false);
  });

  it("shows the recorder for an adult", () => {
    expect(mayRecordVoice("2008-11-13", today)).toBe(true);
    expect(mayRecordVoice("1991-02-02", today)).toBe(true);
  });
});

describe("recording limits", () => {
  it("stops at 90 seconds and keeps a shorter take", () => {
    expect(shouldStopRecording(VOICE_MAX_DURATION_MS - 1)).toBe(false);
    expect(shouldStopRecording(VOICE_MAX_DURATION_MS)).toBe(true);
    expect(keptRecordingDuration(VOICE_MAX_DURATION_MS + 250)).toBe(
      VOICE_MAX_DURATION_MS,
    );
    expect(keptRecordingDuration(0)).toBe(0);
    expect(formatVoiceDuration(90_000)).toBe("1:30");
    expect(formatVoiceDuration(4_200)).toBe("0:04");
  });

  it("rejects an empty, oversized, or over-long take", () => {
    expect(isAcceptableRecording(recording())).toBe(true);
    expect(isAcceptableRecording(recording({ bytes: new Uint8Array() }))).toBe(
      false,
    );
    expect(
      isAcceptableRecording(
        recording({ bytes: new Uint8Array(MAX_VOICE_BYTES + 1) }),
      ),
    ).toBe(false);
    expect(
      isAcceptableRecording(
        recording({ durationMillis: VOICE_MAX_DURATION_MS + 1 }),
      ),
    ).toBe(false);
  });
});

describe("voiceObjectPath", () => {
  it("builds the bucket path and lowercases ids", () => {
    expect(voiceObjectPath(STUDY.toUpperCase(), SESSION, OWNER)).toBe(
      `${STUDY}/${SESSION}/${OWNER}.m4a`,
    );
    expect(voiceObjectPath("study", SESSION, OWNER)).toBeNull();
    expect(isStoredVoicePath(`${STUDY}/${SESSION}/${OWNER}.m4a`)).toBe(true);
    expect(isStoredVoicePath(`${STUDY}/${SESSION}/${OWNER}.webm`)).toBe(false);
    expect(newVoiceOwnerId()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
  });

  it("uses Expo's generator when crypto.randomUUID is missing", () => {
    withUuidSources(
      {
        randomUUID: undefined,
        expoUuid: () => "AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEEE",
      },
      () => {
        expect(newVoiceOwnerId()).toBe("aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee");
      },
    );
  });

  it("skips a generator that throws and still returns an id", () => {
    withUuidSources(
      {
        randomUUID: () => {
          throw new Error("crypto.randomUUID is not a function");
        },
        expoUuid: () => OWNER,
      },
      () => {
        expect(newVoiceOwnerId()).toBe(OWNER);
      },
    );
  });

  it("builds an id from getRandomValues when no UUID generator exists", () => {
    withUuidSources({ randomUUID: undefined, expoUuid: undefined }, () => {
      expect(newVoiceOwnerId()).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
    });
  });
});

/**
 * Runs `body` with `crypto.randomUUID` and `expo.uuidv4` replaced.
 *
 * @param sources - Generators to install. `undefined` removes that source.
 * @param body - The assertion.
 */
function withUuidSources(
  sources: {
    readonly randomUUID: (() => string) | undefined;
    readonly expoUuid: (() => string) | undefined;
  },
  body: () => void,
): void {
  const cryptoDescriptor = Object.getOwnPropertyDescriptor(
    globalThis,
    "crypto",
  );
  const previousExpo = (globalThis as { expo?: unknown }).expo;
  const getRandomValues = globalThis.crypto.getRandomValues.bind(
    globalThis.crypto,
  );
  Object.defineProperty(globalThis, "crypto", {
    configurable: true,
    value: {
      getRandomValues,
      ...(sources.randomUUID === undefined
        ? {}
        : { randomUUID: sources.randomUUID }),
    },
  });
  (globalThis as { expo?: { uuidv4?: () => string } }).expo =
    sources.expoUuid === undefined ? undefined : { uuidv4: sources.expoUuid };
  try {
    body();
  } finally {
    if (cryptoDescriptor === undefined) {
      delete (globalThis as { crypto?: unknown }).crypto;
    } else {
      Object.defineProperty(globalThis, "crypto", cryptoDescriptor);
    }
    (globalThis as { expo?: unknown }).expo = previousExpo;
  }
}

describe("shouldRestartVoicePlayback", () => {
  it("rewinds a memo that has finished, including after the finished flag clears", () => {
    expect(
      shouldRestartVoicePlayback({
        currentTime: 0,
        duration: 10,
        didJustFinish: true,
      }),
    ).toBe(true);
    expect(
      shouldRestartVoicePlayback({
        currentTime: 10,
        duration: 10,
        didJustFinish: false,
      }),
    ).toBe(true);
    expect(
      shouldRestartVoicePlayback({
        currentTime: 9.97,
        duration: 10,
        didJustFinish: false,
      }),
    ).toBe(true);
  });

  it("resumes a memo that is paused before the end", () => {
    expect(
      shouldRestartVoicePlayback({
        currentTime: 4,
        duration: 10,
        didJustFinish: false,
      }),
    ).toBe(false);
    expect(
      shouldRestartVoicePlayback({
        currentTime: 0,
        duration: 10,
        didJustFinish: false,
      }),
    ).toBe(false);
    expect(
      shouldRestartVoicePlayback({
        currentTime: Number.NaN,
        duration: 10,
        didJustFinish: false,
      }),
    ).toBe(false);
  });
});

describe("parseDiscussionContent", () => {
  it("keeps text, a voice memo, or both", () => {
    expect(parseDiscussionContent("  Hello  ", null, MESSAGES)).toEqual({
      ok: true,
      body: "Hello",
      recording: null,
    });
    const take = recording();
    expect(parseDiscussionContent("   ", take, MESSAGES)).toEqual({
      ok: true,
      body: "",
      recording: take,
    });
    expect(parseDiscussionContent(" Hello ", take, MESSAGES)).toEqual({
      ok: true,
      body: "Hello",
      recording: take,
    });
  });

  it("rejects empty text without a memo, and a take the bucket would refuse", () => {
    expect(parseDiscussionContent("   ", null, MESSAGES)).toEqual({
      ok: false,
      message: COMMENT_MESSAGES.empty,
    });
    expect(
      parseDiscussionContent(
        "Hello",
        recording({ durationMillis: 0 }),
        MESSAGES,
      ),
    ).toEqual({ ok: false, message: VOICE_MESSAGES.couldNotRecord });
  });
});
