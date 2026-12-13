/**
 * One of the three boxes under About Qara.
 */
export type LandingAudienceId = "members" | "leaders" | "everyone";

/**
 * Title and body for one landing box.
 */
export type LandingAudience = {
  readonly id: LandingAudienceId;
  /** Box heading. */
  readonly title: string;
  /** Box body. */
  readonly body: string;
};

/**
 * Sentences on the home at `/`.
 * The sign-in form and its errors live on `/sign-in`.
 */
export const LANDING_MESSAGES = {
  welcome: "We're glad you're here.",
  aboutTitle: "About Qara",
  /** Dictionary headword. It is drawn before the gloss, on the same line. */
  headword: "קרא",
  gloss: "qara' (verb) - to read, to cry out, to proclaim.",
  origin: "Ancient Hebrew.",
  about:
    "Qara is a collaborative platform for groups to study the Bible together. Read passages, comment and react on verses, and interact with other group members.",
  getStarted: "Get Started",
} as const;

/**
 * Where Get Started goes. The landing page looks the same either way.
 */
export type LandingNext = "sign-in" | "studies";

/**
 * A session opens Studies. Otherwise Get Started opens the sign-in form.
 *
 * @param hasSession - Whether this person is already signed in.
 */
export function landingNext(hasSession: boolean): LandingNext {
  if (hasSession) {
    return "studies";
  }
  return "sign-in";
}

/**
 * The three landing boxes. Members and leaders share the top row.
 * Everyone is centered beneath them.
 */
export const LANDING_AUDIENCES: readonly LandingAudience[] = [
  {
    id: "members",
    title: "For Bible Study Members",
    body: "In Biblical times, the holy Scriptures were almost always studied in groups! They were read aloud and discussed among the people. With Qara, you can do the same with your fellow Bible study members.",
  },
  {
    id: "leaders",
    title: "For Bible Study Leaders",
    body: "With Qara, planning and preparing for Bible study sessions is simple! Add passages and resources to a session, answer members' questions, and use our built-in discussion planning resources to help you get ready for in-person meetings!",
  },
  {
    id: "everyone",
    title: "For Everyone",
    body: "Introducing Practices! With Practices, you can explore individual spiritual formation resources, starting with guided prayer practices, with Bible reading, worship, and more on the way! Use our resources to guide your personal time with God.",
  },
];

/**
 * Members and leaders sit side by side. Everyone is the centered box below.
 */
export function landingAudienceLayout(): {
  readonly columns: readonly LandingAudience[];
  readonly centered: LandingAudience;
} {
  const centered = LANDING_AUDIENCES.find(
    (audience) => audience.id === "everyone",
  );
  if (centered === undefined) {
    throw new Error("The landing page is missing For Everyone.");
  }
  return {
    columns: LANDING_AUDIENCES.filter((audience) => audience.id !== "everyone"),
    centered,
  };
}
