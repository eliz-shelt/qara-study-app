import {
  LANDING_MESSAGES,
  landingAudienceLayout,
  landingNext,
} from "../../../src/features/auth/model/landing";

describe("LANDING_MESSAGES", () => {
  it("welcomes a person and gives the dictionary line", () => {
    expect(LANDING_MESSAGES.welcome).toBe("We're glad you're here.");
    expect(LANDING_MESSAGES.aboutTitle).toBe("About Qara");
    expect(LANDING_MESSAGES.headword).toBe("קרא");
    expect(LANDING_MESSAGES.gloss.startsWith("qara'")).toBe(true);
    expect(LANDING_MESSAGES.origin).toBe("Ancient Hebrew.");
    expect(LANDING_MESSAGES.about).toBe(
      "Qara is a collaborative platform for groups to study the Bible together. Read passages, comment and react on verses, and interact with other group members.",
    );
    expect(LANDING_MESSAGES.getStarted).toBe("Get Started");
  });
});

describe("landingAudienceLayout", () => {
  it("puts members and leaders on top and everyone in the center below", () => {
    const layout = landingAudienceLayout();
    expect(layout.columns.map((audience) => audience.title)).toEqual([
      "For Bible Study Members",
      "For Bible Study Leaders",
    ]);
    expect(layout.centered.title).toBe("For Everyone");
    expect(layout.centered.body.startsWith("With Practices,")).toBe(true);
    expect(layout.centered.body.toLowerCase()).not.toContain("coming soon");
    expect(layout.columns[0]?.body).toContain("studied in groups!");
    expect(layout.columns[1]?.body).toContain(
      "planning and preparing for Bible study sessions is simple!",
    );
  });
});

describe("landingNext", () => {
  it("opens sign-in when signed out", () => {
    expect(landingNext(false)).toBe("sign-in");
  });

  it("opens Studies when signed in", () => {
    expect(landingNext(true)).toBe("studies");
  });
});
