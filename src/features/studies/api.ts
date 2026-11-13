import type { PostgrestError } from "@supabase/supabase-js";

import { getSupabase } from "../../lib/supabase";
import {
  createStudyRequestFailure,
  parseCreateStudy,
  toCreateStudyArgs,
} from "./model/create-study";
import type {
  CreateStudyFormInput,
  CreateStudyResult,
} from "./model/create-study";
import {
  JOIN_MESSAGES,
  joinResultFromRows,
  knownJoinErrorMessage,
  parseInviteCode,
  previewResultFromRows,
} from "./model/join-study";
import type {
  JoinStudyInput,
  JoinStudyResult,
  PreviewInviteResult,
} from "./model/join-study";
import { StudiesRequestError } from "./model/studies-error";
import {
  sortStudyMemberships,
  STUDIES_MESSAGES,
  toStudyMembership,
} from "./model/study-membership";
import type { StudyMembership } from "./model/study-membership";
import {
  knownRoleChangeErrorMessage,
  ROLE_MESSAGES,
  toRemovedMembers,
  toStudyMembers,
} from "./model/study-roles";
import type {
  RemovedMember,
  RoleChange,
  RoleChangeResult,
  StudyMember,
} from "./model/study-roles";

/**
 * Lists the signed-in user's studies. Members can read every member row of
 * their studies, so this filters to `userId` and returns one row per study.
 */
export async function listStudyMemberships(
  userId: string,
): Promise<readonly StudyMembership[]> {
  const supabase = getSupabase();
  const { data: membershipRows, error: membershipError } = await supabase
    .from("study_members")
    .select("study_id, role")
    .eq("user_id", userId);

  if (membershipError) {
    throw new StudiesRequestError(STUDIES_MESSAGES.couldNotLoad);
  }

  if (membershipRows.length === 0) {
    return [];
  }

  const { data: studyRows, error: studyError } = await supabase
    .from("studies")
    .select("id, name, description")
    .in(
      "id",
      membershipRows.map((row) => row.study_id),
    );

  if (studyError) {
    throw new StudiesRequestError(STUDIES_MESSAGES.couldNotLoad);
  }

  const studiesById = new Map(studyRows.map((study) => [study.id, study]));
  const memberships: StudyMembership[] = [];

  for (const row of membershipRows) {
    const membership = toStudyMembership({
      role: row.role,
      study: studiesById.get(row.study_id) ?? null,
    });
    if (membership === null) {
      throw new StudiesRequestError(STUDIES_MESSAGES.couldNotLoad);
    }
    memberships.push(membership);
  }

  return sortStudyMemberships(memberships);
}

/**
 * Loads one study and the signed-in user's role in it.
 * Returns null when the user is not a member or the study does not exist.
 */
export async function fetchStudyMembership(
  studyId: string,
  userId: string,
): Promise<StudyMembership | null> {
  const supabase = getSupabase();
  const { data: membership, error: membershipError } = await supabase
    .from("study_members")
    .select("role")
    .eq("study_id", studyId)
    .eq("user_id", userId)
    .maybeSingle();

  if (membershipError) {
    throw new StudiesRequestError(STUDIES_MESSAGES.couldNotLoadStudy);
  }
  if (!membership) {
    return null;
  }

  const { data: study, error: studyError } = await supabase
    .from("studies")
    .select("id, name, description")
    .eq("id", studyId)
    .maybeSingle();

  if (studyError) {
    throw new StudiesRequestError(STUDIES_MESSAGES.couldNotLoadStudy);
  }

  const result = toStudyMembership({ role: membership.role, study });
  if (result === null) {
    throw new StudiesRequestError(STUDIES_MESSAGES.couldNotLoadStudy);
  }
  return result;
}

/**
 * Birthdate of the signed-in user, used to decide whether to show
 * Create Study and the voice recorder. Returns null when the private profile row is missing.
 */
export async function fetchOwnBirthdate(
  userId: string,
): Promise<string | null> {
  const { data, error } = await getSupabase()
    .from("profile_private")
    .select("birthdate")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new StudiesRequestError(STUDIES_MESSAGES.couldNotCheckAge);
  }

  return data?.birthdate ?? null;
}

/**
 * Creates a study. The database writes the shared invite. The client never
 * sends a code.
 */
export async function createStudy(
  input: CreateStudyFormInput,
): Promise<CreateStudyResult> {
  const parsed = parseCreateStudy(input);
  if (!parsed.ok) {
    return parsed;
  }

  const { data, error } = await getSupabase().rpc(
    "create_study",
    toCreateStudyArgs(parsed.value),
  );

  if (error || typeof data !== "string" || data.length === 0) {
    return createStudyRequestFailure(error ? { message: error.message } : null);
  }

  return { ok: true, studyId: data };
}

/**
 * Shared invite code for a study, or null when this person cannot read one.
 * Leaders and admins can read it. Members receive no row.
 */
export async function fetchSharedInviteCode(
  studyId: string,
): Promise<string | null> {
  const { data, error } = await getSupabase()
    .from("invites")
    .select("code")
    .eq("study_id", studyId)
    .is("email", null)
    .is("revoked_at", null)
    .maybeSingle();

  if (error) {
    throw new StudiesRequestError(STUDIES_MESSAGES.couldNotLoadInvite);
  }

  return data?.code ?? null;
}

/**
 * Loads the study name and Study Social Contract for a code.
 * An unusable code returns a message and reveals nothing else.
 */
export async function previewInvite(
  code: string,
): Promise<PreviewInviteResult> {
  const parsed = parseInviteCode(code);
  if (!parsed.ok) {
    return { ok: false, formMessage: parsed.message };
  }

  const { data, error } = await getSupabase().rpc("preview_invite", {
    code: parsed.code,
  });

  if (error) {
    const known = knownJoinErrorMessage(error);
    if (known) {
      return { ok: false, formMessage: known };
    }
    throw new StudiesRequestError(JOIN_MESSAGES.couldNotPreview);
  }

  return previewResultFromRows(data);
}

/**
 * Joins the study for a code. The database writes the membership.
 */
export async function joinStudy(
  input: JoinStudyInput,
): Promise<JoinStudyResult> {
  const parsed = parseInviteCode(input.code);
  if (!parsed.ok) {
    return { ok: false, formMessage: parsed.message };
  }

  const { data, error } = await getSupabase().rpc("join_study", {
    code: parsed.code,
    acknowledged_contract: input.acknowledgedContract,
  });

  if (error) {
    const known = knownJoinErrorMessage(error);
    if (known) {
      return { ok: false, formMessage: known };
    }
    throw new StudiesRequestError(JOIN_MESSAGES.couldNotJoin);
  }

  return joinResultFromRows(data);
}

/**
 * Lists everyone in a study with their display name and role.
 * Members read co-members' names, so this needs no privileged call.
 */
export async function listStudyMembers(
  studyId: string,
  viewerUserId: string,
): Promise<readonly StudyMember[]> {
  const supabase = getSupabase();
  const { data: memberRows, error: memberError } = await supabase
    .from("study_members")
    .select("user_id, role")
    .eq("study_id", studyId);

  if (memberError) {
    throw new StudiesRequestError(ROLE_MESSAGES.couldNotLoadMembers);
  }

  const { data: profileRows, error: profileError } = await supabase
    .from("profiles")
    .select("id, display_name")
    .in(
      "id",
      memberRows.map((row) => row.user_id),
    );

  if (profileError) {
    throw new StudiesRequestError(ROLE_MESSAGES.couldNotLoadMembers);
  }

  const members = toStudyMembers(memberRows, profileRows, viewerUserId);
  if (members === null) {
    throw new StudiesRequestError(ROLE_MESSAGES.couldNotLoadMembers);
  }
  return members;
}

/**
 * Lists people removed from a study. Only leaders and admins may call this.
 */
export async function listStudyRemovals(
  studyId: string,
): Promise<readonly RemovedMember[]> {
  const { data, error } = await getSupabase().rpc("list_study_removals", {
    study_id: studyId,
  });

  if (error) {
    throw new StudiesRequestError(ROLE_MESSAGES.couldNotLoadRemovals);
  }

  return toRemovedMembers(data);
}

/**
 * Applies one role, removal, leave, or delete change through its RPC.
 */
export async function changeStudyRole(
  change: RoleChange,
): Promise<RoleChangeResult> {
  const error = await sendRoleChange(change);
  if (!error) {
    return { ok: true };
  }

  const known = knownRoleChangeErrorMessage(error);
  if (known) {
    return { ok: false, formMessage: known };
  }
  throw new StudiesRequestError(ROLE_MESSAGES.couldNotUpdate);
}

/**
 * Calls the RPC for a change and returns its error, or null on success.
 */
async function sendRoleChange(
  change: RoleChange,
): Promise<PostgrestError | null> {
  const supabase = getSupabase();
  switch (change.kind) {
    case "grantLeader":
      return (await supabase.rpc("grant_leader", memberArgs(change))).error;
    case "revokeLeader":
      return (await supabase.rpc("revoke_leader", memberArgs(change))).error;
    case "grantAdmin":
      return (await supabase.rpc("grant_admin", memberArgs(change))).error;
    case "removeMember":
      return (await supabase.rpc("remove_member", memberArgs(change))).error;
    case "allowRejoin":
      return (await supabase.rpc("allow_rejoin", memberArgs(change))).error;
    case "stepDownAdmin":
      return (await supabase.rpc("step_down_admin", studyArgs(change))).error;
    case "leaveStudy":
      return (await supabase.rpc("leave_study", studyArgs(change))).error;
    case "deleteStudy":
      return (await supabase.rpc("delete_study", studyArgs(change))).error;
  }
}

/**
 * RPC arguments for a change aimed at one person.
 */
function memberArgs(change: {
  readonly studyId: string;
  readonly userId: string;
}) {
  return { study_id: change.studyId, user_id: change.userId };
}

/**
 * RPC arguments for a change to the caller's own membership or the study.
 */
function studyArgs(change: { readonly studyId: string }) {
  return { study_id: change.studyId };
}
