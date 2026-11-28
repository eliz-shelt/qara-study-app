/**
 * One-time introductions and the help text beside key controls.
 * Seen-state is stored on the device. A new device shows an introduction again.
 */

/**
 * Introductions, in the order a person can meet them.
 * `arrival` is the first signed-in visit.
 * Later introductions wait until `arrival` has been dismissed.
 */
export const GUIDE_IDS = [
  "arrival",
  "create-study",
  "join-session",
  "prepare-discussion",
] as const;

/**
 * One introduction.
 */
export type GuideId = (typeof GUIDE_IDS)[number];

/**
 * One card in an introduction.
 */
export type GuideStep = {
  /** Short heading. */
  readonly title: string;
  /** What to do on this screen. */
  readonly body: string;
};

/**
 * Facts that change the arrival introduction.
 * Teens cannot create a study, so that introduction does not offer it.
 */
export type GuideAudience = {
  /** True when this person may create a study. */
  readonly canCreateStudy: boolean;
};

/**
 * The label a help control shows after it is opened.
 */
export const HINT_HIDE_LABEL = "Hide help";

/**
 * Help text. Each one stays available after its introduction is gone.
 */
export const HINTS = {
  createStudy:
    "A study is one group. You invite people, then add a session for them to read.",
  inviteCode:
    "Enter the code your leader shared. It opens their study so you can join.",
  sessions: "A session is one passage. Open it to read and respond.",
  newSession: "Add the passage your group will read before you meet.",
  shareInvite: "Share this code so someone can join the study.",
  createStudyForm:
    "Name the group. You can add a description and a Study Social Contract if you want them.",
  newSessionForm:
    "Give the session a title and a passage. The group can read it after you publish.",
  joinStudy:
    "Joining adds you to this study. Then open a session to read and respond.",
  respond:
    "Choose a verse to react, comment, or ask a question. A reaction is enough, and it does not show your name.",
  hideTools:
    "Hide tools leaves the passage. Show tools brings the buttons back.",
  prepareDiscussion:
    "See the group's reactions, questions, and comments before you meet.",
  publish: "Publishing lets the group read this passage and respond.",
  discussionGroups:
    "Reactions, questions, comments, and who has posted describe the group. They are not a score for one person.",
  discussionDraft:
    "A draft is a starting point for the meeting. You can download it after it is ready.",
} as const;

/**
 * A help control. The text lives in `HINTS`.
 */
export type HintId = keyof typeof HINTS;

/**
 * The closed label for each help control.
 */
export const HINT_LABELS: Record<HintId, string> = {
  createStudy: "About a study",
  inviteCode: "About the invite code",
  sessions: "About sessions",
  newSession: "About a new session",
  shareInvite: "About this code",
  createStudyForm: "About this form",
  newSessionForm: "About this session",
  joinStudy: "About joining",
  respond: "How to respond",
  hideTools: "About tools",
  prepareDiscussion: "About Prepare discussion",
  publish: "About publishing",
  discussionGroups: "About this screen",
  discussionDraft: "About the draft",
};

const ARRIVAL_WELCOME: GuideStep = {
  title: "Welcome",
  body: "We're glad you're here. Qara is where a group reads a passage and responds before you meet.",
};

const ARRIVAL_MENU: GuideStep = {
  title: "The menu",
  body: "Studies, Activity, and Profile are along the bottom. Studies holds your groups. Activity lists recent comments and questions. Profile is your account. Practices is coming soon.",
};

const CREATE_STUDY_STEPS: readonly GuideStep[] = [
  {
    title: "Name the group",
    body: "Give the study a name people will recognize. A description and a Study Social Contract are optional.",
  },
  {
    title: "After you create it",
    body: "Share the invite code so people can join. Then add a session with the passage you will read.",
  },
];

const JOIN_SESSION_STEPS: readonly GuideStep[] = [
  {
    title: "Read the passage",
    body: "The verses are the main thing on this screen.",
  },
  {
    title: "Respond on a verse",
    body: "Choose a verse to react, comment, or ask a question. A reaction is enough. Others see how many people reacted, not your name.",
  },
  {
    title: "Hide the tools",
    body: "Hide tools leaves the passage by itself. Show tools brings the buttons back.",
  },
];

const PREPARE_DISCUSSION_STEPS: readonly GuideStep[] = [
  {
    title: "Where the group is",
    body: "This screen groups reactions, questions, comments, and who has posted. It describes the group, not one person.",
  },
  {
    title: "Prepare the conversation",
    body: "Use what you see here when you meet. Draft a discussion plan when you want a starting point. Members do not see this screen.",
  },
];

/**
 * True when `value` is an introduction id.
 *
 * @param value - A stored string.
 * @returns Whether the string names an introduction.
 */
export function isGuideId(value: string): value is GuideId {
  return (GUIDE_IDS as readonly string[]).includes(value);
}

/**
 * Drops unknown and repeated ids, keeping first-seen order.
 *
 * @param values - Stored strings, which may include junk.
 * @returns The introduction ids.
 */
export function knownGuideIds(values: readonly string[]): readonly GuideId[] {
  const next: GuideId[] = [];
  for (const value of values) {
    if (isGuideId(value) && !next.includes(value)) {
      next.push(value);
    }
  }
  return next;
}

/**
 * Reads a stored list. Invalid JSON and non-arrays count as nothing seen.
 *
 * @param raw - The stored JSON, or null when nothing has been saved.
 * @returns The introduction ids in that JSON.
 */
export function parseSeenGuides(raw: string | null): readonly GuideId[] {
  if (raw === null || raw.trim() === "") {
    return [];
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) {
    return [];
  }
  const values: string[] = [];
  for (const item of parsed) {
    if (typeof item === "string") {
      values.push(item);
    }
  }
  return knownGuideIds(values);
}

/**
 * Writes a seen list as JSON.
 *
 * @param seen - Introduction ids to store.
 * @returns The JSON string.
 */
export function serializeSeenGuides(seen: readonly GuideId[]): string {
  return JSON.stringify(seen);
}

/**
 * Adds an introduction to the seen list. Repeating an id does not duplicate it.
 *
 * @param seen - Ids already stored. Unknown strings are dropped.
 * @param id - The introduction the person finished or skipped.
 * @returns The next seen list.
 */
export function markGuideSeen(
  seen: readonly string[],
  id: GuideId,
): readonly GuideId[] {
  const known = knownGuideIds(seen);
  if (known.includes(id)) {
    return known;
  }
  return [...known, id];
}

/**
 * True when this introduction should open.
 * Every introduction except arrival waits until arrival has been dismissed,
 * so two cards never open at once.
 *
 * @param id - The introduction for the screen that is open.
 * @param seen - Ids already dismissed. Unknown strings are ignored.
 * @returns Whether to show the card.
 */
export function shouldShowGuide(id: GuideId, seen: readonly string[]): boolean {
  const known = knownGuideIds(seen);
  if (known.includes(id)) {
    return false;
  }
  if (id !== "arrival" && !known.includes("arrival")) {
    return false;
  }
  return true;
}

/**
 * The cards for one introduction.
 * Arrival is the only one that changes with the audience. The default
 * audience cannot create a study, so a forgotten flag does not offer Create.
 *
 * @param id - Which introduction.
 * @param audience - Whether this person may create a study.
 * @returns The cards, in order.
 */
export function guideSteps(
  id: GuideId,
  audience: GuideAudience = { canCreateStudy: false },
): readonly GuideStep[] {
  switch (id) {
    case "arrival":
      return arrivalSteps(audience.canCreateStudy);
    case "create-study":
      return CREATE_STUDY_STEPS;
    case "join-session":
      return JOIN_SESSION_STEPS;
    case "prepare-discussion":
      return PREPARE_DISCUSSION_STEPS;
    default: {
      const unexpected: never = id;
      throw new Error(`Unknown guide: ${String(unexpected)}`);
    }
  }
}

/**
 * Label and text for one help control.
 *
 * @param id - Which control.
 * @returns The closed label and the explanation.
 */
export function hintCopy(id: HintId): {
  readonly label: string;
  readonly text: string;
} {
  return { label: HINT_LABELS[id], text: HINTS[id] };
}

/**
 * Arrival cards. Adults hear about creating a study. Teens do not.
 *
 * @param canCreateStudy - True when this person may create a study.
 * @returns The welcome cards.
 */
function arrivalSteps(canCreateStudy: boolean): readonly GuideStep[] {
  if (canCreateStudy) {
    return [
      ARRIVAL_WELCOME,
      ARRIVAL_MENU,
      {
        title: "Studies",
        body: "A study is one group. Open a study to read its sessions. Enter an invite code to join a group, or create a study when you are gathering people.",
      },
    ];
  }
  return [
    ARRIVAL_WELCOME,
    ARRIVAL_MENU,
    {
      title: "Studies",
      body: "A study is one group. Open a study to read its sessions. To join a group, enter the invite code from your leader.",
    },
  ];
}
