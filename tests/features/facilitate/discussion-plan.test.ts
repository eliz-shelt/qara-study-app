import { readUtf8 } from "../../read-utf8.cjs";
import { encodeVerseRef } from "../../../src/lib/bible";
import {
  anonymizeDiscussion,
  canDraftDiscussionPlan,
  DISCUSSION_PLAN_PROMPT,
  DISCUSSION_PLAN_TOKEN_LIMIT,
  discussionDataMessage,
  discussionPlanActionLabel,
  discussionPlanFailureMessage,
  discussionPlanObjectPath,
  discussionPlanReplacesFile,
  discussionPlanStoredPath,
  readDraftBlob,
  discussionPlanProviderCode,
  discussionPlanRequestSchema,
  discussionPlanSystemPrompt,
  draftAccess,
  estimateTokens,
  FOR_EDUCATORS_INCLUDED,
  FOR_EDUCATORS_OMITTED,
  fitDiscussionEvidence,
  groqChatBody,
  groqDraftText,
  passageTextForPlan,
  textResourcesForPlan,
} from "../../../src/features/facilitate/model/discussion-plan";

/**
 * John verse reference.
 */
function john(chapter: number, verse: number): number {
  return encodeVerseRef({ book: 43, chapter, verse });
}

const JOHN_1_1 = john(1, 1);
const JOHN_1_2 = john(1, 2);
const SESSION_ID = "11111111-1111-4111-8111-111111111111";

/**
 * A summary that names two members and keeps a private question separate.
 */
function namedSummary(): unknown {
  return {
    verses: [
      {
        verse_ref: JOHN_1_1,
        comment_count: 1,
        question_count: 1,
        reaction_count: 2,
        reactions: [{ type: "confused", count: 2, user_id: "member-ada" }],
      },
    ],
    public_items: [
      {
        verse_ref: JOHN_1_1,
        posts: [
          {
            id: "comment-1",
            kind: "comment",
            body: "In the beginning",
            display_name: "Ada",
            user_id: "member-ada",
            start_ref: JOHN_1_1,
            end_ref: JOHN_1_2,
          },
          {
            id: "voice-1",
            kind: "comment",
            body: "  ",
            display_name: "Bea",
            user_id: "member-bea",
            start_ref: JOHN_1_1,
            end_ref: JOHN_1_1,
          },
        ],
      },
    ],
    private_questions: [
      {
        id: "private-1",
        body: "A private worry",
        display_name: "Ada",
        user_id: "member-ada",
        start_ref: JOHN_1_1,
        end_ref: JOHN_1_1,
        active: true,
      },
    ],
    members_with_posts: [{ user_id: "member-ada", display_name: "Ada" }],
    members_without_posts: [
      { user_id: "member-bea", display_name: "Bea" },
      { user_id: "member-cy", display_name: "Cy" },
    ],
  };
}

describe("anonymizeDiscussion", () => {
  const evidence = anonymizeDiscussion(namedSummary(), [
    { reference: "John 1:1", text: "In the beginning was the Word." },
  ]);
  const serialized = JSON.stringify(evidence);

  it("drops display names and user ids and does not invent a stand-in", () => {
    expect(evidence).not.toBeNull();
    expect(serialized).not.toContain("Ada");
    expect(serialized).not.toContain("Bea");
    expect(serialized).not.toContain("Cy");
    expect(serialized).not.toContain("member-ada");
    expect(serialized).not.toContain("member-bea");
    expect(serialized).not.toContain("Member A");
    expect(evidence?.verses[0]?.reactions).toEqual([
      { type: "confused", count: 2 },
    ]);
  });

  it("keeps private questions out of the public list", () => {
    expect(evidence?.publicItems).toEqual([
      {
        reference: "John 1:1–2",
        kind: "comment",
        text: "In the beginning",
      },
    ]);
    expect(evidence?.privateQuestions).toEqual([
      { reference: "John 1:1", text: "A private worry" },
    ]);
    expect(evidence?.publicItems.map((item) => item.text)).not.toContain(
      "A private worry",
    );
  });

  it("sends participation as two counts", () => {
    expect(evidence?.postedCount).toBe(1);
    expect(evidence?.notPostedCount).toBe(2);
    expect(typeof evidence?.postedCount).toBe("number");
    expect(typeof evidence?.notPostedCount).toBe("number");
  });
});

describe("textResourcesForPlan", () => {
  it("keeps text notes in reading order and drops links", () => {
    const notes = textResourcesForPlan([
      {
        id: "b",
        type: "link",
        body: "A label",
        url: "https://example.com/study",
        sort: 0,
      },
      { id: "c", type: "text", body: "  Second note  ", sort: 2 },
      { id: "a", type: "text", body: "First note", sort: 1 },
      { id: "d", type: "text", body: "Later tie", sort: 1 },
    ]);
    expect(notes).toEqual([
      { text: "First note" },
      { text: "Later tie" },
      { text: "Second note" },
    ]);
    expect(JSON.stringify(notes)).not.toContain("https://");
    expect(JSON.stringify(notes)).not.toContain("A label");
  });

  it("rejects a row that is not a text or link resource", () => {
    expect(
      textResourcesForPlan([{ id: "a", type: "video", body: "no", sort: 0 }]),
    ).toBeNull();
    expect(textResourcesForPlan("notes")).toBeNull();
  });
});

describe("passageTextForPlan", () => {
  const verses = [
    { reference: "John 1:1", text: "In the beginning was the Word." },
  ];

  it("sends verse text for the World English Bible and references only for ESV", () => {
    expect(passageTextForPlan("web", verses)).toEqual(verses);
    expect(passageTextForPlan("esv", verses)).toEqual([]);
  });
});

describe("fitDiscussionEvidence", () => {
  it("shortens a long post so the request stays under 6000 tokens", () => {
    const evidence = anonymizeDiscussion(namedSummary(), []);
    expect(evidence).not.toBeNull();
    if (!evidence) {
      return;
    }
    const long = {
      ...evidence,
      publicItems: [
        {
          reference: "John 1:1",
          kind: "comment" as const,
          text: "word ".repeat(20_000),
        },
      ],
    };
    const fitted = fitDiscussionEvidence(long, "You draft a plan.");
    const tokens = estimateTokens(
      groqChatBody("You draft a plan.", discussionDataMessage(fitted)),
    );
    expect(tokens).toBeLessThanOrEqual(DISCUSSION_PLAN_TOKEN_LIMIT);
    expect(fitted.publicItems[0]?.text.length).toBeLessThan(
      long.publicItems[0].text.length,
    );
    expect(fitted.postedCount).toBe(1);
    expect(fitted.notPostedCount).toBe(2);
    expect(JSON.stringify(fitted)).not.toContain("Ada");
  });

  it("shortens a long leader note so the request stays under 6000 tokens", () => {
    const evidence = anonymizeDiscussion(
      namedSummary(),
      [],
      [{ text: "note ".repeat(20_000) }],
    );
    expect(evidence).not.toBeNull();
    if (!evidence) {
      return;
    }
    const fitted = fitDiscussionEvidence(evidence, "You draft a plan.");
    const tokens = estimateTokens(
      groqChatBody("You draft a plan.", discussionDataMessage(fitted)),
    );
    expect(tokens).toBeLessThanOrEqual(DISCUSSION_PLAN_TOKEN_LIMIT);
    expect(fitted.leaderNotes[0]?.text.length).toBeLessThan(
      evidence.leaderNotes[0]?.text.length ?? 0,
    );
  });
});

describe("draftAccess", () => {
  it("rejects a missing token, a member, and another study's session", () => {
    expect(
      draftAccess({
        hasJwt: false,
        sessionFound: false,
        isLeader: false,
        published: false,
      }),
    ).toEqual({ ok: false, code: "missing_jwt" });
    expect(
      draftAccess({
        hasJwt: true,
        sessionFound: true,
        isLeader: false,
        published: true,
      }),
    ).toEqual({ ok: false, code: "not_a_leader" });
    expect(
      draftAccess({
        hasJwt: true,
        sessionFound: false,
        isLeader: false,
        published: false,
      }),
    ).toEqual({ ok: false, code: "not_a_leader" });
  });

  it("allows a leader of a published session only", () => {
    expect(
      draftAccess({
        hasJwt: true,
        sessionFound: true,
        isLeader: true,
        published: false,
      }),
    ).toEqual({ ok: false, code: "invalid_input" });
    expect(
      draftAccess({
        hasJwt: true,
        sessionFound: true,
        isLeader: true,
        published: true,
      }),
    ).toEqual({ ok: true });
  });
});

describe("discussion plan request", () => {
  it("accepts a session id and rejects anything else", () => {
    expect(
      discussionPlanRequestSchema.safeParse({ sessionId: SESSION_ID }).success,
    ).toBe(true);
    expect(discussionPlanRequestSchema.safeParse({}).success).toBe(false);
    expect(
      discussionPlanRequestSchema.safeParse({ sessionId: "nope" }).success,
    ).toBe(false);
    expect(
      discussionPlanRequestSchema.safeParse({
        sessionId: SESSION_ID,
        studyId: SESSION_ID,
      }).success,
    ).toBe(false);
  });

  it("leaves out For Educators unless the leader asks for it", () => {
    const withoutFlag = discussionPlanRequestSchema.safeParse({
      sessionId: SESSION_ID,
    });
    expect(withoutFlag.success && withoutFlag.data.showPrinciples).toBe(false);
    const withFlag = discussionPlanRequestSchema.safeParse({
      sessionId: SESSION_ID,
      showPrinciples: true,
    });
    expect(withFlag.success && withFlag.data.showPrinciples).toBe(true);
    expect(
      discussionPlanRequestSchema.safeParse({
        sessionId: SESSION_ID,
        showPrinciples: "yes",
      }).success,
    ).toBe(false);
  });

  it("reports a missing key or HTTP 429 as plan_unavailable", () => {
    expect(discussionPlanProviderCode(false, null)).toBe("plan_unavailable");
    expect(discussionPlanProviderCode(true, 429)).toBe("plan_unavailable");
    expect(discussionPlanProviderCode(true, 500)).toBe("plan_failed");
    expect(discussionPlanProviderCode(true, 200)).toBeNull();
  });

  it("reads draft text and ignores an empty completion", () => {
    expect(
      groqDraftText({
        choices: [{ message: { content: "  Spend time here." } }],
      }),
    ).toBe("Spend time here.");
    expect(
      groqDraftText({ choices: [{ message: { content: "  " } }] }),
    ).toBeNull();
    expect(groqDraftText({ error: { message: "bad key" } })).toBeNull();
  });
});

describe("discussion plan prompt", () => {
  it("keeps the bundled prompt equal to the markdown file", () => {
    const file = readUtf8(
      "supabase/functions/_shared/discussion-plan-prompt.md",
    );
    expect(DISCUSSION_PLAN_PROMPT).toBe(file);
  });

  it("ends with the leader's For Educators choice", () => {
    const included = discussionPlanSystemPrompt(DISCUSSION_PLAN_PROMPT, true);
    const omitted = discussionPlanSystemPrompt(DISCUSSION_PLAN_PROMPT, false);
    expect(included.startsWith(DISCUSSION_PLAN_PROMPT.trimEnd())).toBe(true);
    expect(included.trimEnd().endsWith(FOR_EDUCATORS_INCLUDED)).toBe(true);
    expect(omitted.trimEnd().endsWith(FOR_EDUCATORS_OMITTED)).toBe(true);
    expect(omitted).not.toContain(FOR_EDUCATORS_INCLUDED);
  });
});

describe("canDraftDiscussionPlan", () => {
  it("shows the control only to a leader of a published session", () => {
    expect(canDraftDiscussionPlan("admin", "published")).toBe(true);
    expect(canDraftDiscussionPlan("leader", "published")).toBe(true);
    expect(canDraftDiscussionPlan("member", "published")).toBe(false);
    expect(canDraftDiscussionPlan("admin", "draft")).toBe(false);
  });
});

describe("discussionPlanFailureMessage", () => {
  it("explains that a plan cannot be drafted when the provider is unavailable", () => {
    expect(discussionPlanFailureMessage("plan_unavailable")).toBe(
      "A discussion plan cannot be drafted right now.",
    );
    expect(discussionPlanFailureMessage("plan_failed")).toBe(
      "The draft could not be written. Try again.",
    );
  });
});

describe("shared discussion plan", () => {
  it("asks to regenerate only when a draft is already shown", () => {
    expect(discussionPlanActionLabel(false, false)).toBe(
      "Draft a discussion plan",
    );
    expect(discussionPlanActionLabel(false, true)).toBe(
      "Drafting a discussion plan…",
    );
    expect(discussionPlanActionLabel(true, false)).toBe(
      "Regenerate discussion draft",
    );
    expect(discussionPlanActionLabel(true, true)).toBe(
      "Regenerating the discussion draft…",
    );
  });

  it("inserts the first draft and replaces one that is already saved", () => {
    expect(discussionPlanReplacesFile(false)).toBe(false);
    expect(discussionPlanReplacesFile(true)).toBe(true);
  });

  it("names the one file every leader of the study shares", () => {
    expect(
      discussionPlanObjectPath(
        "AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA",
        "BBBBBBBB-BBBB-4BBB-8BBB-BBBBBBBBBBBB",
      ),
    ).toBe(
      "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.md",
    );
    expect(discussionPlanObjectPath("study", "session")).toBeNull();
  });

  it("downloads the row's file for this session", () => {
    expect(
      discussionPlanStoredPath(
        "AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA/BBBBBBBB-BBBB-4BBB-8BBB-BBBBBBBBBBBB.md",
        "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      ),
    ).toBe(
      "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.md",
    );
    expect(
      discussionPlanStoredPath(
        "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/cccccccc-cccc-4ccc-8ccc-cccccccccccc.md",
        "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      ),
    ).toBeNull();
  });

  it("reads a draft file when Blob has no text method", async () => {
    const blob = new Blob([" Shared draft. "]);
    Object.defineProperty(blob, "text", { value: undefined });
    /**
     * Test stand-in for Expo Go's FileReader.
     */
    class DraftFileReader {
      result: string | ArrayBuffer | null = null;
      error: Error | null = null;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;

      /**
       * Decodes the blob and completes the read.
       *
       * @param file - Blob whose text method is missing.
       */
      readAsText(file: Blob): void {
        file.arrayBuffer().then(
          (buffer) => {
            this.result = new TextDecoder().decode(buffer);
            this.onload?.();
          },
          () => {
            this.onerror?.();
          },
        );
      }
    }
    const previous = globalThis.FileReader;
    globalThis.FileReader =
      DraftFileReader as unknown as typeof globalThis.FileReader;
    try {
      await expect(readDraftBlob(blob)).resolves.toBe(" Shared draft. ");
    } finally {
      globalThis.FileReader = previous;
    }
  });
});
