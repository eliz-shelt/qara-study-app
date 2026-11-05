import { isStudyLeader, isStudyRole } from "./study-membership";
import type { StudyRole } from "./study-membership";

const ROLE_ORDER: Record<StudyRole, number> = {
  admin: 0,
  leader: 1,
  member: 2,
};

/**
 * A change one person makes to another person's place in a study.
 */
export type MemberChangeKind =
  | "grantLeader"
  | "revokeLeader"
  | "grantAdmin"
  | "removeMember"
  | "allowRejoin";

/**
 * A change a person makes to their own place in a study, or to the study.
 */
export type SelfChangeKind = "stepDownAdmin" | "leaveStudy" | "deleteStudy";

/**
 * Every role, removal, and leave action on the study home.
 */
export type RoleChangeKind = MemberChangeKind | SelfChangeKind;

/**
 * One role or membership change, with the ids its RPC needs.
 */
export type RoleChange =
  | {
      readonly kind: MemberChangeKind;
      readonly studyId: string;
      readonly userId: string;
    }
  | { readonly kind: SelfChangeKind; readonly studyId: string };

/**
 * Result of a role change. A refusal the screen can explain is a result,
 * not a throw.
 */
export type RoleChangeResult =
  { readonly ok: true } | { readonly ok: false; readonly formMessage: string };

/**
 * One person in a study, as the leader tools show them.
 */
export type StudyMember = {
  /** Auth user id. */
  readonly userId: string;
  /** Unique display name. */
  readonly displayName: string;
  /** Role in the study. */
  readonly role: StudyRole;
  /** True for the signed-in person. */
  readonly isSelf: boolean;
};

/**
 * One person a leader removed, who cannot rejoin until allowed.
 */
export type RemovedMember = {
  /** Auth user id. */
  readonly userId: string;
  /** Unique display name. */
  readonly displayName: string;
  /** When the removal happened, as an ISO timestamp. */
  readonly removedAt: string;
};

/**
 * One `study_members` row, before mapping.
 */
export type StudyMemberRow = {
  /** Auth user id. */
  readonly user_id: string;
  /** Role text. */
  readonly role: string;
};

/**
 * One `profiles` row, before mapping.
 */
export type ProfileRow = {
  /** Auth user id. */
  readonly id: string;
  /** Unique display name. */
  readonly display_name: string;
};

/**
 * One `list_study_removals` row, before mapping.
 */
export type RemovedMemberRow = {
  /** Auth user id. */
  readonly user_id: string;
  /** Unique display name. */
  readonly display_name: string;
  /** Removal time. */
  readonly removed_at: string;
};

/**
 * Button labels for each change.
 */
export const ROLE_CHANGE_LABELS: Record<RoleChangeKind, string> = {
  grantLeader: "Make leader",
  revokeLeader: "Revoke leader",
  grantAdmin: "Make admin",
  removeMember: "Remove",
  allowRejoin: "Allow rejoin",
  stepDownAdmin: "Step down as admin",
  leaveStudy: "Leave study",
  deleteStudy: "Delete study",
};

/**
 * Messages for the member tools. Database errors stay off the screen except
 * for the named failures the screen can explain.
 */
export const ROLE_MESSAGES = {
  couldNotLoadMembers: "Could not load members. Try again.",
  couldNotLoadRemovals: "Could not load removed members. Try again.",
  couldNotUpdate: "Could not update this study. Try again.",
  lastAdmin: "Make someone else an admin first. Every study needs an admin.",
  adminRequired: "Only an admin can do that.",
  leaderRequired: "Only a leader can do that.",
  adultRequired: "Only adults can be leaders or admins.",
  invalidTargetRole: "That change does not apply to this person's role.",
  notAMember: "That person is no longer in this study.",
  notRemoved: "That person is no longer on the removed list.",
} as const;

const KNOWN_ERRORS: readonly (readonly [string, string])[] = [
  ["last_admin", ROLE_MESSAGES.lastAdmin],
  ["admin_required", ROLE_MESSAGES.adminRequired],
  ["leader_required", ROLE_MESSAGES.leaderRequired],
  ["adult_required", ROLE_MESSAGES.adultRequired],
  ["invalid_target_role", ROLE_MESSAGES.invalidTargetRole],
  ["not_a_member", ROLE_MESSAGES.notAMember],
  ["not_removed", ROLE_MESSAGES.notRemoved],
];

const NEEDS_CONFIRMATION: ReadonlySet<RoleChangeKind> = new Set([
  "grantAdmin",
  "removeMember",
  "stepDownAdmin",
  "leaveStudy",
  "deleteStudy",
]);

/**
 * Actions the viewer may take on another person in the list. Admins change
 * roles; leaders and admins remove members. No one acts on an admin, and a
 * leader is revoked before removal.
 */
export function memberActionsFor(
  viewerRole: StudyRole,
  target: StudyMember,
): readonly MemberChangeKind[] {
  if (target.isSelf || target.role === "admin") {
    return [];
  }
  if (viewerRole === "admin") {
    return target.role === "member"
      ? ["grantLeader", "grantAdmin", "removeMember"]
      : ["revokeLeader", "grantAdmin"];
  }
  if (viewerRole === "leader" && target.role === "member") {
    return ["removeMember"];
  }
  return [];
}

/**
 * Actions the viewer may take on their own membership or the whole study.
 */
export function selfActionsFor(
  viewerRole: StudyRole,
): readonly SelfChangeKind[] {
  return viewerRole === "admin"
    ? ["stepDownAdmin", "leaveStudy", "deleteStudy"]
    : ["leaveStudy"];
}

/**
 * True when the viewer sees the member and removed lists.
 */
export function canManageMembers(viewerRole: StudyRole): boolean {
  return isStudyLeader(viewerRole);
}

/**
 * True for changes that cannot be undone by the person making them.
 */
export function roleChangeNeedsConfirmation(kind: RoleChangeKind): boolean {
  return NEEDS_CONFIRMATION.has(kind);
}

/**
 * True when the change ends the viewer's access, so the screen leaves the study.
 */
export function roleChangeLeavesStudy(kind: RoleChangeKind): boolean {
  return kind === "leaveStudy" || kind === "deleteStudy";
}

/**
 * User-facing message for a known role-change failure. Returns null for any
 * other error, so the caller shows a generic message instead.
 */
export function knownRoleChangeErrorMessage(
  error: { readonly message: string } | null,
): string | null {
  const message = error?.message ?? "";
  const known = KNOWN_ERRORS.find(([name]) => message.includes(name));
  return known ? known[1] : null;
}

/**
 * Joins membership rows to display names. Sorts admins, then leaders, then
 * members, each by name. Returns null when a role is unknown or a name is
 * missing.
 */
export function toStudyMembers(
  memberRows: readonly StudyMemberRow[],
  profileRows: readonly ProfileRow[],
  viewerUserId: string,
): readonly StudyMember[] | null {
  const namesById = new Map(
    profileRows.map((profile) => [profile.id, profile.display_name]),
  );
  const members: StudyMember[] = [];

  for (const row of memberRows) {
    const displayName = namesById.get(row.user_id);
    if (displayName === undefined || !isStudyRole(row.role)) {
      return null;
    }
    members.push({
      userId: row.user_id,
      displayName,
      role: row.role,
      isSelf: row.user_id === viewerUserId,
    });
  }

  return members.sort(
    (left, right) =>
      ROLE_ORDER[left.role] - ROLE_ORDER[right.role] ||
      left.displayName.localeCompare(right.displayName),
  );
}

/**
 * Maps `list_study_removals` rows. The database already orders them.
 */
export function toRemovedMembers(
  rows: readonly RemovedMemberRow[],
): readonly RemovedMember[] {
  return rows.map((row) => ({
    userId: row.user_id,
    displayName: row.display_name,
    removedAt: row.removed_at,
  }));
}
