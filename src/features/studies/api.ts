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
import { StudiesRequestError } from "./model/studies-error";
import {
  sortStudyMemberships,
  STUDIES_MESSAGES,
  toStudyMembership,
} from "./model/study-membership";
import type { StudyMembership } from "./model/study-membership";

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
 * Birthdate of the signed-in user, used only to decide whether to show
 * Create Study. Returns null when the private profile row is missing.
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
