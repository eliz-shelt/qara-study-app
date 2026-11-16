const STUDY_ROLES = ["member", "leader", "admin"] as const;

/**
 * Role stored on `study_members`. An admin is a leader with extra powers.
 */
export type StudyRole = (typeof STUDY_ROLES)[number];

/**
 * Study fields the list and the study home both show.
 */
export type StudySummary = {
  /** Study id. */
  readonly id: string;
  /** Study name. */
  readonly name: string;
  /** Optional description. Null when the leader left it blank. */
  readonly description: string | null;
};

/**
 * One signed-in person's membership in a study.
 */
export type StudyMembership = StudySummary & {
  /** This person's role in the study. */
  readonly role: StudyRole;
};

/**
 * A membership row joined to its study, before validation.
 */
export type StudyMembershipSource = {
  /** Role text from `study_members`. */
  readonly role: string;
  /** Study row, or null when the study could not be read. */
  readonly study: StudySummary | null;
};

const STUDY_ROLE_LABELS: Record<StudyRole, string> = {
  member: "Member",
  leader: "Leader",
  admin: "Admin",
};

/**
 * Signed-in studies list.
 */
export const STUDIES_PATH = "/studies";

/**
 * Adult create form. Teens who open this path are sent back to {@link STUDIES_PATH}.
 */
export const CREATE_STUDY_PATH = "/studies/new";

/**
 * Messages for loading and opening studies.
 */
export const STUDIES_MESSAGES = {
  couldNotLoad: "Could not load studies. Try again.",
  couldNotLoadStudy: "Could not load this study. Try again.",
  unavailable: "This study is not available.",
  couldNotCheckAge:
    "Could not check whether you can create a study. Try again.",
  couldNotLoadInvite: "Could not load the invite code. Try again.",
  empty: "Nothing's here yet.",
  create: "Create a Study",
  join: "Join a Study",
} as const;

/**
 * True when `value` is a study role.
 */
export function isStudyRole(value: string): value is StudyRole {
  return (STUDY_ROLES as readonly string[]).includes(value);
}

/**
 * Role name shown on the list and the study home.
 */
export function studyRoleLabel(role: StudyRole): string {
  return STUDY_ROLE_LABELS[role];
}

/**
 * True for a leader or an admin. Admins are leaders with extra powers, and
 * both can read the shared invite.
 */
export function isStudyLeader(role: StudyRole): boolean {
  return role === "leader" || role === "admin";
}

/**
 * Role word on the studies list. An admin is a leader here.
 * The word Admin stays on actions only an admin can do.
 */
export function studiesListRoleLabel(role: StudyRole): "Member" | "Leader" {
  return isStudyLeader(role) ? "Leader" : "Member";
}

/**
 * Path of one study home.
 */
export function studyPath(studyId: string): string {
  return `${STUDIES_PATH}/${studyId}`;
}

/**
 * Builds a membership from a role and a study row.
 * Returns null when the role is unknown or the study is missing.
 */
export function toStudyMembership(
  source: StudyMembershipSource,
): StudyMembership | null {
  if (source.study === null || !isStudyRole(source.role)) {
    return null;
  }

  return {
    id: source.study.id,
    name: source.study.name,
    description: source.study.description,
    role: source.role,
  };
}

/**
 * Orders memberships by name, then id, so the list stays stable.
 */
export function sortStudyMemberships(
  memberships: readonly StudyMembership[],
): readonly StudyMembership[] {
  return [...memberships].sort((left, right) => {
    const byName = left.name.localeCompare(right.name);
    if (byName !== 0) {
      return byName;
    }
    return left.id.localeCompare(right.id);
  });
}
