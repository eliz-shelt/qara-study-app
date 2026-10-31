import { z } from "zod";

import { isAdult } from "../../../lib/age";

/**
 * Matches `studies_name_length` in the studies migration.
 */
export const STUDY_NAME_MAX_LENGTH = 100;

/**
 * Matches `studies_description_length` in the studies migration.
 */
export const STUDY_DESCRIPTION_MAX_LENGTH = 1000;

/**
 * Matches `studies_social_contract_length` in the studies migration.
 */
export const STUDY_SOCIAL_CONTRACT_MAX_LENGTH = 4000;

const CREATE_STUDY_FIELDS = ["name", "description", "socialContract"] as const;

const CREATE_STUDY_FIELD_SET: ReadonlySet<string> = new Set(
  CREATE_STUDY_FIELDS,
);

const ADULT_REQUIRED = "adult_required";
const STUDY_NAME_REQUIRED = "study_name_required";

/**
 * Messages the create form shows. Database errors stay off the screen except
 * for the two named failures the form can explain.
 */
export const CREATE_STUDY_MESSAGES = {
  nameRequired: "Enter a study name.",
  nameTooLong: `Name must be ${STUDY_NAME_MAX_LENGTH} characters or fewer.`,
  descriptionTooLong: `Description must be ${STUDY_DESCRIPTION_MAX_LENGTH} characters or fewer.`,
  socialContractTooLong: `Study Social Contract must be ${STUDY_SOCIAL_CONTRACT_MAX_LENGTH} characters or fewer.`,
  adultRequired: "Only adults can create a study.",
  couldNotCreate: "Could not create the study. Try again.",
} as const;

/**
 * A field on the create form.
 */
export type CreateStudyField = (typeof CREATE_STUDY_FIELDS)[number];

/**
 * Values collected from the form, before validation.
 */
export type CreateStudyFormInput = {
  /** Study name. */
  readonly name: string;
  /** Description. Blank becomes null. */
  readonly description: string;
  /** Study Social Contract. Blank becomes null. */
  readonly socialContract: string;
};

/**
 * Fields passed to `create_study` after validation. The server writes the
 * shared invite code. This object has no code field.
 */
export type NewStudy = {
  /** Trimmed name. */
  readonly name: string;
  /** Trimmed description, or null when the field was blank. */
  readonly description: string | null;
  /** Trimmed Study Social Contract, or null when the field was blank. */
  readonly socialContract: string | null;
};

/**
 * Arguments for `create_study`. Omitted text fields stay null in the database.
 */
export type CreateStudyArgs = {
  /** Trimmed name. */
  readonly name: string;
  /** Trimmed description, when the leader wrote one. */
  readonly description?: string;
  /** Trimmed Study Social Contract, when the leader wrote one. */
  readonly social_contract?: string;
};

/**
 * Field messages from a rejected create, plus an optional form-level message.
 */
export type CreateStudyFailure = {
  readonly ok: false;
  /** First message for each invalid field. */
  readonly fieldErrors: Partial<Record<CreateStudyField, string>>;
  /** Shown when the failure is not tied to one field. */
  readonly formMessage?: string;
};

/**
 * Result of validating or creating a study.
 */
export type CreateStudyResult =
  { readonly ok: true; readonly studyId: string } | CreateStudyFailure;

/**
 * A validated study, or the field errors that blocked it.
 */
export type ParsedCreateStudy =
  { readonly ok: true; readonly value: NewStudy } | CreateStudyFailure;

/**
 * True when this birthdate is an adult today, so the create form may be shown.
 * A missing or invalid date stays hidden. `create_study` still rejects teens.
 */
export function canCreateStudy(
  birthdate: string | null,
  today: Date = new Date(),
): boolean {
  if (birthdate === null || birthdate.trim() === "") {
    return false;
  }

  try {
    return isAdult(birthdate, today);
  } catch {
    return false;
  }
}

/**
 * Validates the create form. Does not call `create_study`.
 */
export function parseCreateStudy(
  input: CreateStudyFormInput,
): ParsedCreateStudy {
  const parsed = createStudySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };
  }

  return { ok: true, value: parsed.data };
}

/**
 * Maps a validated study to `create_study` arguments. Blank optional fields
 * are omitted so the database stores null.
 */
export function toCreateStudyArgs(study: NewStudy): CreateStudyArgs {
  return {
    name: study.name,
    ...(study.description === null ? {} : { description: study.description }),
    ...(study.socialContract === null
      ? {}
      : { social_contract: study.socialContract }),
  };
}

/**
 * Maps a failed `create_study` call to a form result. The raw database text
 * is not shown.
 */
export function createStudyRequestFailure(
  error: { readonly message: string } | null,
): CreateStudyFailure {
  const message = error?.message ?? "";
  if (message.includes(ADULT_REQUIRED)) {
    return {
      ok: false,
      fieldErrors: {},
      formMessage: CREATE_STUDY_MESSAGES.adultRequired,
    };
  }
  if (message.includes(STUDY_NAME_REQUIRED)) {
    return {
      ok: false,
      fieldErrors: { name: CREATE_STUDY_MESSAGES.nameRequired },
    };
  }
  return {
    ok: false,
    fieldErrors: {},
    formMessage: CREATE_STUDY_MESSAGES.couldNotCreate,
  };
}

const createStudySchema = z.object({
  name: z
    .string()
    .trim()
    .refine((value) => value.length > 0, {
      error: CREATE_STUDY_MESSAGES.nameRequired,
    })
    .refine((value) => value.length <= STUDY_NAME_MAX_LENGTH, {
      error: CREATE_STUDY_MESSAGES.nameTooLong,
    }),
  description: optionalText(
    STUDY_DESCRIPTION_MAX_LENGTH,
    CREATE_STUDY_MESSAGES.descriptionTooLong,
  ),
  socialContract: optionalText(
    STUDY_SOCIAL_CONTRACT_MAX_LENGTH,
    CREATE_STUDY_MESSAGES.socialContractTooLong,
  ),
});

/**
 * Trims optional text. Blank becomes null. Over-long text is rejected.
 */
function optionalText(maxLength: number, tooLong: string) {
  return z
    .string()
    .trim()
    .refine((value) => value.length <= maxLength, { error: tooLong })
    .transform((value) => (value.length === 0 ? null : value));
}

/**
 * Keeps the first Zod message for each form field.
 */
function fieldErrorsFrom(
  error: z.ZodError,
): Partial<Record<CreateStudyField, string>> {
  const fieldErrors: Partial<Record<CreateStudyField, string>> = {};

  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field !== "string" || !isCreateStudyField(field)) {
      continue;
    }
    if (!fieldErrors[field]) {
      fieldErrors[field] = issue.message;
    }
  }

  return fieldErrors;
}

/**
 * True when `value` is one of the create form fields.
 */
function isCreateStudyField(value: string): value is CreateStudyField {
  return CREATE_STUDY_FIELD_SET.has(value);
}
