import { encodeVerseRef } from "../../../src/lib/bible";
import {
  canOpenFacilitation,
  describeFacilitation,
  FACILITATION_MESSAGES,
  FACILITATION_SECTIONS,
  parseFacilitationSummary,
} from "../../../src/features/facilitate/model/facilitation-summary";
import type {
  FacilitationCopy,
  FacilitationSummary,
} from "../../../src/features/facilitate/model/facilitation-summary";

/**
 * John verse reference.
 */
function john(chapter: number, verse: number): number {
  return encodeVerseRef({ book: 43, chapter, verse });
}

const JOHN_1_1 = john(1, 1);
const JOHN_1_4 = john(1, 4);
const JOHN_1_5 = john(1, 5);

/**
 * A summary with confusion on John 1:1, sadness on John 1:5, and a quiet John 1:4.
 */
function sampleSummary(): FacilitationSummary {
  return {
    verses: [
      {
        verseRef: JOHN_1_1,
        commentCount: 1,
        questionCount: 1,
        reactionCount: 3,
        reactions: [
          { type: "confused", count: 2 },
          { type: "happy", count: 1 },
        ],
      },
      {
        verseRef: JOHN_1_5,
        commentCount: 0,
        questionCount: 0,
        reactionCount: 1,
        reactions: [{ type: "sad", count: 1 }],
      },
      {
        verseRef: john(1, 2),
        commentCount: 0,
        questionCount: 0,
        reactionCount: 0,
        reactions: [],
      },
      {
        verseRef: JOHN_1_4,
        commentCount: 0,
        questionCount: 0,
        reactionCount: 0,
        reactions: [],
      },
    ],
    publicItems: [
      {
        verseRef: JOHN_1_1,
        posts: [
          {
            id: "comment-1",
            kind: "comment",
            body: "In the beginning",
            voice: false,
            deleted: false,
            displayName: "Ada",
            userId: "member-ada",
            startRef: JOHN_1_1,
            endRef: JOHN_1_1,
          },
          {
            id: "question-open",
            kind: "question",
            body: "Who is the Word?",
            voice: false,
            deleted: false,
            displayName: "Ada",
            userId: "member-ada",
            startRef: JOHN_1_1,
            endRef: JOHN_1_1,
          },
          {
            id: "question-answered",
            kind: "question",
            body: "What is the light?",
            voice: false,
            deleted: false,
            displayName: "Bea",
            userId: "member-bea",
            startRef: JOHN_1_1,
            endRef: JOHN_1_1,
          },
        ],
      },
    ],
    privateQuestions: [
      {
        id: "private-active",
        body: "Private worry",
        voice: false,
        deleted: false,
        displayName: "Ada",
        userId: "member-ada",
        startRef: JOHN_1_1,
        endRef: JOHN_1_1,
        active: true,
      },
      {
        id: "private-left",
        body: "I am leaving",
        voice: false,
        deleted: false,
        displayName: "Former member",
        userId: null,
        startRef: JOHN_1_4,
        endRef: JOHN_1_4,
        active: false,
      },
    ],
    membersWithPosts: [{ userId: "member-ada", displayName: "Ada" }],
    membersWithoutPosts: [{ userId: "member-bea", displayName: "Bea" }],
  };
}

/**
 * Lines under one section title.
 */
function lines(copy: FacilitationCopy, title: string): readonly string[] {
  return copy.sections.find((section) => section.title === title)?.lines ?? [];
}

describe("FACILITATION_MESSAGES", () => {
  it("names the way back to the session", () => {
    expect(FACILITATION_MESSAGES.backToSession).toBe("Back to session");
  });
});

describe("canOpenFacilitation", () => {
  it("opens for a leader or an admin and not for a member", () => {
    expect(canOpenFacilitation("leader")).toBe(true);
    expect(canOpenFacilitation("admin")).toBe(true);
    expect(canOpenFacilitation("member")).toBe(false);
  });
});

describe("describeFacilitation", () => {
  const copy = describeFacilitation(sampleSummary(), [
    { postId: "question-answered", deleted: false },
    { postId: "question-open", deleted: true },
  ]);
  const text = copy.sections.flatMap((section) => section.lines).join(" ");

  it("names the verse with the strongest confusion and does not rank a person", () => {
    expect(FACILITATION_SECTIONS.feeling).toBe("Reactions");
    const feeling = lines(copy, FACILITATION_SECTIONS.feeling);
    expect(feeling[0]).toBe(
      "The strongest confusion or hard feeling is on John 1:1: 2 Confused, 1 Happy.",
    );
    expect(feeling).toContain("John 1:5: 1 Sad.");
    expect(text).not.toMatch(/top student|rank|score/i);
  });

  it("names an unanswered public question and skips one that has a reply", () => {
    const unanswered = lines(copy, FACILITATION_SECTIONS.unanswered);
    expect(unanswered).toEqual(["Who is the Word? on John 1:1, from Ada."]);
  });

  it("names private questions and whether the asker is still a member", () => {
    expect(lines(copy, FACILITATION_SECTIONS.privateQuestions)).toEqual([
      "Private worry on John 1:1, from Ada. This asker is still in the study.",
      "I am leaving on John 1:4, from Former member. This asker is no longer in the study.",
    ]);
  });

  it("counts comments and questions only, so someone who only reacted has not posted", () => {
    expect(lines(copy, FACILITATION_SECTIONS.participation)).toEqual([
      "Posted a comment or question: Ada.",
      "Have not posted a comment or question: Bea.",
    ]);
  });

  it("puts who has posted after the public comments", () => {
    expect(copy.sections.map((section) => section.title)).toEqual([
      "Reactions",
      "Unanswered public questions",
      "Private questions",
      "Public comments and questions",
      "Who has posted",
    ]);
  });

  it("does not list verses that have no response", () => {
    expect(text).not.toMatch(/no comments, questions, or reactions/);
    expect(copy.sections.map((section) => section.title)).not.toContain(
      "Verses with no response",
    );
  });
});

describe("parseFacilitationSummary", () => {
  it("rejects a reaction total that includes a user id", () => {
    const payload = {
      verses: [
        {
          verse_ref: JOHN_1_1,
          comment_count: 0,
          question_count: 0,
          reaction_count: 1,
          reactions: [{ type: "confused", count: 1, user_id: "member-ada" }],
        },
      ],
      public_items: [],
      private_questions: [],
      members_with_posts: [],
      members_without_posts: [],
    };
    expect(parseFacilitationSummary(payload)).toBeNull();
  });

  it("names an empty body as a voice memo, which is how a voice-only post is stored", () => {
    const payload = {
      verses: [],
      public_items: [
        {
          verse_ref: JOHN_1_1,
          posts: [
            {
              id: "blank",
              kind: "comment",
              body: "",
              display_name: "Ada",
              user_id: "member-ada",
              start_ref: JOHN_1_1,
              end_ref: JOHN_1_1,
            },
          ],
        },
      ],
      private_questions: [],
      members_with_posts: [],
      members_without_posts: [],
    };
    const summary = parseFacilitationSummary(payload);
    const copy = summary ? describeFacilitation(summary, []) : null;
    expect(
      lines(copy ?? { sections: [] }, FACILITATION_SECTIONS.publicItems),
    ).toEqual(["John 1:1. Ada commented: Voice memo"]);
  });

  it("names a voice memo and a removed comment", () => {
    const payload = {
      verses: [],
      public_items: [
        {
          verse_ref: JOHN_1_1,
          posts: [
            {
              id: "voice",
              kind: "comment",
              body: "",
              voice: true,
              deleted: false,
              display_name: "Ada",
              user_id: "member-ada",
              start_ref: JOHN_1_1,
              end_ref: JOHN_1_1,
            },
            {
              id: "removed",
              kind: "comment",
              body: "",
              voice: false,
              deleted: true,
              display_name: "Bea",
              user_id: "member-bea",
              start_ref: JOHN_1_1,
              end_ref: JOHN_1_1,
            },
          ],
        },
      ],
      private_questions: [],
      members_with_posts: [],
      members_without_posts: [],
    };
    const summary = parseFacilitationSummary(payload);
    const copy = summary ? describeFacilitation(summary, []) : null;
    expect(
      lines(copy ?? { sections: [] }, FACILITATION_SECTIONS.publicItems),
    ).toEqual([
      "John 1:1. Ada commented: Voice memo",
      "John 1:1. Bea commented: This comment has been deleted",
    ]);
  });

  it("reads a summary whose reaction totals are only type and count", () => {
    const payload = {
      verses: [
        {
          verse_ref: JOHN_1_5,
          comment_count: 0,
          question_count: 0,
          reaction_count: 1,
          reactions: [{ type: "happy", count: 1 }],
        },
      ],
      public_items: [],
      private_questions: [],
      members_with_posts: [],
      members_without_posts: [{ user_id: "member-bea", display_name: "Bea" }],
    };
    const summary = parseFacilitationSummary(payload);
    expect(summary?.verses[0]?.reactions).toEqual([
      { type: "happy", count: 1 },
    ]);
    const copy = summary ? describeFacilitation(summary, []) : null;
    expect(
      lines(copy ?? { sections: [] }, FACILITATION_SECTIONS.feeling)[0],
    ).toBe("The strongest warm or curious response is on John 1:5: 1 Happy.");
  });
});
