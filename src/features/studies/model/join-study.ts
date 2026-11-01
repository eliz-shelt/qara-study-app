import { inviteCodeSchema } from "../../../lib/invite-code";

const JOIN_STATUSES = ["joined", "already_member"] as const;

const INVALID_INVITE = "invalid_invite";
const REMOVED_FROM_STUDY = "removed_from_study";
const CONTRACT_REQUIRED = "contract_required";
const PROFILE_REQUIRED = "profile_required";

/**
 * Postgres `no_data_found`, raised for every unusable invite code.
 */
const NO_DATA_FOUND = "P0002";

/**
 * Messages for entering a code and joining. Database errors stay off the
 * screen except for the named failures the screen can explain.
 */
export const JOIN_MESSAGES = {
  codeRequired: "Enter an invite code.",
  codeInvalid: "This invite code is not valid.",
  missingCode: "This invite link is missing a code.",
  couldNotPreview: "Could not open this invite. Try again.",
  couldNotJoin: "Could not join this study. Try again.",
  removed: "You were removed from this study and cannot rejoin with this code.",
  contractRequired: "Acknowledge the Study Social Contract to join.",
  profileRequired: "Finish creating your account before joining.",
} as const;

/**
 * Result of `join_study`: a new member, or someone who already belongs.
 */
export type JoinStatus = (typeof JOIN_STATUSES)[number];

/**
 * What `preview_invite` is allowed to reveal: the name and the contract.
 */
export type InvitePreview = {
  /** Study name. */
  readonly name: string;
  /** Study Social Contract, or null when the study has none. */
  readonly socialContract: string | null;
};

/**
 * A code that matches the invite format, or the message that explains why not.
 */
export type ParsedInviteCode =
  | { readonly ok: true; readonly code: string }
  | { readonly ok: false; readonly message: string };

/**
 * Result of previewing an invite. An unusable code is a result, not a throw,
 * so the screen can show it without retrying the request.
 */
export type PreviewInviteResult =
  | { readonly ok: true; readonly preview: InvitePreview }
  | { readonly ok: false; readonly formMessage: string };

/**
 * Fields passed to `join_study`.
 */
export type JoinStudyInput = {
  /** Invite code, validated before the call. */
  readonly code: string;
  /** True when the person acknowledged a Study Social Contract. */
  readonly acknowledgedContract: boolean;
};

/**
 * Result of joining. `studyId` is where the screen sends the person.
 */
export type JoinStudyResult =
  | {
      readonly ok: true;
      readonly studyId: string;
      readonly status: JoinStatus;
    }
  | { readonly ok: false; readonly formMessage: string };

/**
 * One preview row from `preview_invite`, before mapping.
 */
export type InvitePreviewRow = {
  /** Study name. */
  readonly name: string;
  /** Contract text. Null when the study has none. */
  readonly social_contract: string | null;
};

/**
 * One join row from `join_study`, before mapping.
 */
export type JoinStudyRow = {
  /** Study the code belongs to. */
  readonly study_id: string;
  /** `joined` or `already_member`. */
  readonly status: string;
};

/**
 * Trims and uppercases an invite code, then checks the Locked-decisions format.
 */
export function parseInviteCode(input: string): ParsedInviteCode {
  const code = input.trim().toUpperCase();
  if (code.length === 0) {
    return { ok: false, message: JOIN_MESSAGES.codeRequired };
  }
  if (!inviteCodeSchema.safeParse(code).success) {
    return { ok: false, message: JOIN_MESSAGES.codeInvalid };
  }
  return { ok: true, code };
}

/**
 * Maps a preview row to the fields the join screen may show.
 */
export function toInvitePreview(row: InvitePreviewRow): InvitePreview {
  const contract = row.social_contract?.trim() ?? "";
  return {
    name: row.name.trim(),
    socialContract: contract.length === 0 ? null : contract,
  };
}

/**
 * True when joining requires the Study Social Contract checkbox.
 */
export function joinNeedsAcknowledgement(
  socialContract: string | null,
): boolean {
  return socialContract !== null && socialContract.trim() !== "";
}

/**
 * True when Join may be submitted. A study with a contract stays blocked
 * until the person acknowledges it.
 */
export function canAcknowledgeJoin(
  socialContract: string | null,
  acknowledged: boolean,
): boolean {
  return !joinNeedsAcknowledgement(socialContract) || acknowledged;
}

/**
 * Maps preview rows to a screen result. A missing row is a failure.
 */
export function previewResultFromRows(
  rows: readonly InvitePreviewRow[] | null,
): PreviewInviteResult {
  const row = rows?.[0];
  if (!row) {
    return { ok: false, formMessage: JOIN_MESSAGES.couldNotPreview };
  }

  const preview = toInvitePreview(row);
  if (preview.name.length === 0) {
    return { ok: false, formMessage: JOIN_MESSAGES.couldNotPreview };
  }

  return { ok: true, preview };
}

/**
 * Maps join rows to a screen result. An unknown status is a failure.
 */
export function joinResultFromRows(
  rows: readonly JoinStudyRow[] | null,
): JoinStudyResult {
  const row = rows?.[0];
  if (!row || row.study_id.length === 0 || !isJoinStatus(row.status)) {
    return { ok: false, formMessage: JOIN_MESSAGES.couldNotJoin };
  }

  return { ok: true, studyId: row.study_id, status: row.status };
}

/**
 * User-facing message for a known preview or join failure.
 * Returns null when the error is not one of those, so the caller can show
 * a generic message instead of the database text.
 */
export function knownJoinErrorMessage(
  error: { readonly message: string; readonly code?: string } | null,
): string | null {
  const message = error?.message ?? "";
  if (message.includes(INVALID_INVITE) || error?.code === NO_DATA_FOUND) {
    return JOIN_MESSAGES.codeInvalid;
  }
  if (message.includes(REMOVED_FROM_STUDY)) {
    return JOIN_MESSAGES.removed;
  }
  if (message.includes(CONTRACT_REQUIRED)) {
    return JOIN_MESSAGES.contractRequired;
  }
  if (message.includes(PROFILE_REQUIRED)) {
    return JOIN_MESSAGES.profileRequired;
  }
  return null;
}

/**
 * True when `value` is a join status the screen can navigate from.
 */
function isJoinStatus(value: string): value is JoinStatus {
  return (JOIN_STATUSES as readonly string[]).includes(value);
}
