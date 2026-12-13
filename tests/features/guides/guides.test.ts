import {
  GUIDE_IDS,
  HINT_LABELS,
  HINTS,
  guideSteps,
  hintCopy,
  isGuideId,
  knownGuideIds,
  markGuideSeen,
  parseSeenGuides,
  serializeSeenGuides,
  shouldShowGuide,
  type HintId,
} from "../../../src/features/guides/model/guides";

describe("shouldShowGuide", () => {
  it("shows arrival first and holds the others", () => {
    expect(shouldShowGuide("arrival", [])).toBe(true);
    expect(shouldShowGuide("create-study", [])).toBe(false);
    expect(shouldShowGuide("join-session", [])).toBe(false);
    expect(shouldShowGuide("prepare-discussion", [])).toBe(false);
  });

  it("shows a later introduction only after arrival is dismissed", () => {
    expect(shouldShowGuide("create-study", ["arrival"])).toBe(true);
    expect(shouldShowGuide("join-session", ["arrival"])).toBe(true);
    expect(
      shouldShowGuide("prepare-discussion", ["arrival", "join-session"]),
    ).toBe(true);
  });

  it("hides an introduction that was already dismissed", () => {
    expect(shouldShowGuide("arrival", ["arrival"])).toBe(false);
    expect(shouldShowGuide("create-study", ["arrival", "create-study"])).toBe(
      false,
    );
  });

  it("ignores unknown stored ids", () => {
    expect(shouldShowGuide("arrival", ["nope"])).toBe(true);
    expect(shouldShowGuide("join-session", ["nope"])).toBe(false);
  });
});

describe("markGuideSeen", () => {
  it("adds an id once and drops junk", () => {
    expect(markGuideSeen(["nope", "arrival"], "arrival")).toEqual(["arrival"]);
    expect(markGuideSeen(["arrival"], "join-session")).toEqual([
      "arrival",
      "join-session",
    ]);
  });
});

describe("parseSeenGuides", () => {
  it("returns nothing for an empty or invalid value", () => {
    expect(parseSeenGuides(null)).toEqual([]);
    expect(parseSeenGuides("  ")).toEqual([]);
    expect(parseSeenGuides("nope")).toEqual([]);
    expect(parseSeenGuides('{"arrival":true}')).toEqual([]);
  });

  it("keeps known ids once, in order", () => {
    expect(
      parseSeenGuides('["arrival","arrival",3,"nope","join-session"]'),
    ).toEqual(["arrival", "join-session"]);
  });
});

describe("serializeSeenGuides", () => {
  it("round-trips the seen list", () => {
    expect(parseSeenGuides(serializeSeenGuides([...GUIDE_IDS]))).toEqual([
      ...GUIDE_IDS,
    ]);
  });
});

describe("guideSteps", () => {
  it("offers create to an adult and not to a teen", () => {
    const adult = guideSteps("arrival", { canCreateStudy: true })
      .map((step) => step.body)
      .join(" ");
    const teen = guideSteps("arrival")
      .map((step) => step.body)
      .join(" ");
    expect(adult).toContain("We're glad you're here!");
    expect(adult).toContain("Activity lists recent comments and questions.");
    expect(adult.toLowerCase()).toContain("create a study");
    expect(teen).toContain("We're glad you're here!");
    expect(teen).toContain("Practices has guided practices");
    expect(teen.toLowerCase()).not.toContain("coming soon");
    expect(teen.toLowerCase()).not.toContain("create");
    expect(teen.toLowerCase()).toContain("invite code");
  });

  it("describes the first study, the first session, and the first discussion", () => {
    expect(guideSteps("create-study").map((step) => step.title)).toEqual([
      "Naming your study",
      "After creating a study",
    ]);
    const session = guideSteps("join-session")
      .map((step) => step.body)
      .join(" ");
    expect(session).toContain("not your name");
    expect(session).not.toContain("Hide tools");
    expect(guideSteps("join-session").map((step) => step.title)).toEqual([
      "Read the passage",
      "Respond on a verse",
    ]);
    const discussion = guideSteps("prepare-discussion")
      .map((step) => step.body)
      .join(" ");
    expect(discussion).toContain("who has posted");
    expect(discussion.toLowerCase()).not.toContain("score");
  });
});

describe("hintCopy", () => {
  it("uses the current labels for the renamed prompts", () => {
    expect(hintCopy("newSession").label).toBe("Creating a new session");
    expect(hintCopy("editMembers").label).toBe("Editing members");
    expect(hintCopy("discussionGroups").label).toBe("About this page");
    expect(hintCopy("discussionDraft").label).toBe("About drafting a plan");
    expect(hintCopy("shareInvite").text).toBe(
      "Anyone with this code can join your study.",
    );
    expect(hintCopy("leadersAndAdmins")).toEqual({
      label: "Leaders and Admins",
      text: "Leaders can create sessions, remove members, and view private questions. Admins can grant and revoke leadership and admin status. By default, the admin of a group is the person who created it.",
    });
  });

  it("gives every help control a label and a sentence", () => {
    const ids = Object.keys(HINTS) as HintId[];
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      const copy = hintCopy(id);
      expect(copy.label).toBe(HINT_LABELS[id]);
      expect(copy.text.length).toBeGreaterThan(0);
      expect(copy.text).not.toContain("!");
      expect(copy.label).not.toContain("!");
    }
  });
});

describe("isGuideId", () => {
  it("accepts only the known introductions", () => {
    expect(isGuideId("arrival")).toBe(true);
    expect(isGuideId("create-study")).toBe(true);
    expect(isGuideId("score")).toBe(false);
  });
});

describe("knownGuideIds", () => {
  it("drops duplicates", () => {
    expect(knownGuideIds(["arrival", "arrival", "join-session"])).toEqual([
      "arrival",
      "join-session",
    ]);
  });
});
