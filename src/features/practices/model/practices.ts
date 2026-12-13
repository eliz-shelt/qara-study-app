/**
 * Path of the Practices home, which lists the disciplines.
 */
export const PRACTICES_PATH = "/practices" as const;

/**
 * Copy shared by the Practices screens.
 */
export const PRACTICES_MESSAGES = {
  comingSoon: "Coming soon",
  disciplineUnavailable: "This discipline is not available yet.",
  practiceUnavailable: "This practice is not available.",
  searchLabel: "Search practices",
  searchPlaceholder: "Name or tag",
  tagFilterLabel: "Filter by tag",
  noMatches: "No practices match your search.",
} as const;

/**
 * A spiritual discipline that groups related practices, such as Prayer.
 */
export type Discipline = {
  /** URL segment, such as `prayer`. */
  readonly id: string;
  /** Name shown on the Practices home and as the discipline screen title. */
  readonly name: string;
  /** False while the discipline has no practices to open. */
  readonly available: boolean;
};

/**
 * One block of a practice's text: a step heading or a paragraph.
 */
export type PracticeBlock = {
  readonly kind: "heading" | "paragraph";
  readonly text: string;
};

/**
 * One practice within a discipline.
 */
export type Practice = {
  /** URL segment, unique within its discipline. */
  readonly id: string;
  /** Id of the {@link Discipline} this practice belongs to. */
  readonly disciplineId: string;
  /** Name shown on the practice box and as the practice screen title. */
  readonly name: string;
  /** Search terms. A practice can have any number of tags. */
  readonly tags: readonly string[];
  /** Body of the practice screen, in reading order. */
  readonly content: readonly PracticeBlock[];
};

/**
 * Builds a step heading block.
 *
 * @param text - Heading text, such as "A: Adoration".
 */
function heading(text: string): PracticeBlock {
  return { kind: "heading", text };
}

/**
 * Builds a paragraph block.
 *
 * @param text - Paragraph text.
 */
function paragraph(text: string): PracticeBlock {
  return { kind: "paragraph", text };
}

/**
 * Disciplines in the order the Practices home shows them.
 */
export const DISCIPLINES: readonly Discipline[] = [
  { id: "prayer", name: "Prayer", available: true },
  { id: "bible-reading", name: "Bible Reading", available: false },
  { id: "worship", name: "Worship", available: false },
];

/**
 * Every practice, in the order its discipline screen shows them.
 */
export const PRACTICES: readonly Practice[] = [
  {
    id: "sift",
    disciplineId: "prayer",
    name: "SIFT",
    tags: ["Centering", "Reflection", "Opening"],
    content: [
      paragraph(
        "SIFT is a reflective prayer practice that is helpful for centering your body, thoughts, and emotions for a time of prayer, as well as being honest before God about where you are right in the moment. The goal of this exercise is to offer your current state to the Lord, not to judge yourself for what you're thinking or feeling. As such, it's a good practice to start a time of prayer with, and a good one to pair with others.",
      ),
      paragraph(
        "Spend as much time as you need on each step before moving on to the next; we recommend at least 30 seconds to a minute if not more.",
      ),
      paragraph(
        "Start by finding a comfortable, quiet position. Close your eyes and take a few deep breaths.",
      ),
      heading("S: Sensing"),
      paragraph(
        "What are you sensing in your body right now? Where is there tension, or pain, or discomfort? Acknowledge those things, offering them to the Lord, without judgement.",
      ),
      heading("I: Images"),
      paragraph(
        "Are there any images coming to your mind as you sit? Maybe scenes from the day, imaginative ideas, or past memories are coming to mind. Again, acknowledge those things before the Lord. Ask if there's something He is trying to show you in those things, and then let them go.",
      ),
      heading("F: Feeling"),
      paragraph(
        "What are you feeling in your emotions right now? Is there excitement, or joy, or sadness, or grief, or anxiety? Again, acknowledge those things and give them to the Lord.",
      ),
      heading("T: Thinking"),
      paragraph(
        "What thoughts are coming to mind? Perhaps worries about the day, items from your to-do list, judgements on yourself or others, or even reflection on the current practice. Instead of letting those thoughts deepen or spiral, just acknowledge them, and offer them to God.",
      ),
    ],
  },
  {
    id: "acts",
    disciplineId: "prayer",
    name: "ACTS",
    tags: ["Structured", "Gratitude", "Praise"],
    content: [
      paragraph(
        "ACTS is a great model for learning different elements of prayer. Each step focuses on a different type of prayer, together both honoring the Lord and bringing our concerns to Him. Spend as much time as you need on each step.",
      ),
      heading("A: Adoration"),
      paragraph(
        "Adoration focuses on praising God for who He is. Who has God been to you today? In your lifetime? What are attributes of God you admire?",
      ),
      paragraph(
        'Example: "God, I praise You because You are kind. You forgive my sins and care about me and my life. You have shown Your kindness in your treatment of me and my loved ones."',
      ),
      paragraph(
        "Hint: Try pairing this step with a favorite worship song, or with a reading of one of the Psalms.",
      ),
      heading("C: Confession"),
      paragraph(
        "Confession is when we admit to God the wrongs we've done and ask forgiveness. Is there something you need to ask God's forgiveness for? Maybe you acted out of anger, or neglected to do something you should have, or are holding on to bitterness. Whatever it is, admit it to the Lord. Confession is a powerful practice that frees us from the weight of our sin. God is faithful to forgive!",
      ),
      paragraph(
        "Extra step: Consider whether there's anything God is asking you to confess to someone else, something God wants you to forgive, or something God wants you to apologize for. Confession with other trusted followers of Jesus is a powerful thing.",
      ),
      heading("T: Thanksgiving"),
      paragraph(
        "Thank God for what He has done in your life! Gratitude to the Lord is an important spiritual practice. Is there a way God has blessed you lately? A promise He's given you? A way you've seen Him work? Something He's sustaining you through? Take this time to thank Him.",
      ),
      paragraph(
        "Example: Lord, thank You for giving me time with my friends this week.",
      ),
      heading("S: Supplication"),
      paragraph(
        "Supplication is a fancy word for \"asking.\" This is probably the type of prayer you're most familiar with: asking God to work in different ways in your life or in someone else's life. Is there a place you need God to move in your life? Do you have a friend or loved one who needs God to intervene in a situation? Are there desires of your heart that you want to ask God to fulfill? Ask Him. Nothing is so big He can't handle it, or so small it's not important to Him. He cares about you.",
      ),
      paragraph(
        "Hint: If you struggle to remember others' prayer requests, write them down in the notes app on your phone! Then, whenever you pray, pull up the note and pray for a few people. Don't forget to follow up to see how God worked in their lives!",
      ),
    ],
  },
];

/**
 * Finds an available discipline by id. Returns null for an unknown id or a
 * discipline that is still coming soon, so a typed URL cannot open it.
 *
 * @param disciplineId - URL segment from the route.
 * @param disciplines - Disciplines to search. Defaults to {@link DISCIPLINES}.
 */
export function findAvailableDiscipline(
  disciplineId: string,
  disciplines: readonly Discipline[] = DISCIPLINES,
): Discipline | null {
  const discipline = disciplines.find((item) => item.id === disciplineId);
  return discipline?.available ? discipline : null;
}

/**
 * Practices that belong to one discipline, in display order.
 *
 * @param disciplineId - Id of the discipline.
 * @param practices - Practices to filter. Defaults to {@link PRACTICES}.
 */
export function practicesInDiscipline(
  disciplineId: string,
  practices: readonly Practice[] = PRACTICES,
): readonly Practice[] {
  return practices.filter((practice) => practice.disciplineId === disciplineId);
}

/**
 * Finds one practice inside one discipline.
 *
 * @param disciplineId - Id of the discipline from the route.
 * @param practiceId - Id of the practice from the route.
 * @param practices - Practices to search. Defaults to {@link PRACTICES}.
 */
export function findPractice(
  disciplineId: string,
  practiceId: string,
  practices: readonly Practice[] = PRACTICES,
): Practice | null {
  return (
    practices.find(
      (practice) =>
        practice.disciplineId === disciplineId && practice.id === practiceId,
    ) ?? null
  );
}

/**
 * Practices whose name or any tag contains the query, ignoring case and
 * surrounding spaces. A blank query keeps every practice.
 *
 * @param practices - Practices to search.
 * @param query - Text from the search field.
 */
export function searchPractices(
  practices: readonly Practice[],
  query: string,
): readonly Practice[] {
  const needle = query.trim().toLowerCase();
  if (needle.length === 0) {
    return practices;
  }
  return practices.filter(
    (practice) =>
      practice.name.toLowerCase().includes(needle) ||
      practice.tags.some((tag) => tag.toLowerCase().includes(needle)),
  );
}

/**
 * Every distinct tag across the practices, sorted A to Z. Tags that differ
 * only in case count once, keeping the first spelling.
 *
 * @param practices - Practices whose tags to collect.
 */
export function uniqueTags(practices: readonly Practice[]): readonly string[] {
  const byKey = new Map<string, string>();
  for (const tag of practices.flatMap((practice) => practice.tags)) {
    const key = tag.toLowerCase();
    if (!byKey.has(key)) {
      byKey.set(key, tag);
    }
  }
  return [...byKey.values()].sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: "base" }),
  );
}

/**
 * True when the tag is in the selection, ignoring case.
 *
 * @param selected - Currently selected tags.
 * @param tag - Tag to look for.
 */
export function isTagSelected(
  selected: readonly string[],
  tag: string,
): boolean {
  const key = tag.toLowerCase();
  return selected.some((item) => item.toLowerCase() === key);
}

/**
 * Adds the tag to the selection, or removes it when it is already selected.
 *
 * @param selected - Currently selected tags.
 * @param tag - Tag that was pressed.
 */
export function toggleTag(
  selected: readonly string[],
  tag: string,
): readonly string[] {
  if (isTagSelected(selected, tag)) {
    const key = tag.toLowerCase();
    return selected.filter((item) => item.toLowerCase() !== key);
  }
  return [...selected, tag];
}

/**
 * Practices that have every selected tag, ignoring case. An empty selection
 * keeps every practice.
 *
 * @param practices - Practices to filter.
 * @param selected - Tags a practice must all have.
 */
export function filterByTags(
  practices: readonly Practice[],
  selected: readonly string[],
): readonly Practice[] {
  return practices.filter((practice) =>
    selected.every((tag) => isTagSelected(practice.tags, tag)),
  );
}

/**
 * Path of one discipline's screen.
 *
 * @param disciplineId - Id of the discipline.
 */
export function disciplinePath(disciplineId: string): string {
  return `${PRACTICES_PATH}/${disciplineId}`;
}

/**
 * Path of one practice's screen.
 *
 * @param practice - The practice to open.
 */
export function practicePath({ disciplineId, id }: Practice): string {
  return `${disciplinePath(disciplineId)}/${id}`;
}
