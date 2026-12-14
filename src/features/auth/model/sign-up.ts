import { z } from "zod";

import { isOldEnoughToJoin, parseBirthdate } from "../../../lib/age";
import { isPasswordValid, PASSWORD_RULE_MESSAGE } from "./password";

/**
 * Display names are 3 to 30 ASCII letters, digits, underscores, or hyphens
 * (decision 003). The profiles check uses the same pattern.
 */
const DISPLAY_NAME_PATTERN = /^[A-Za-z0-9_-]{3,30}$/;

const SIGN_UP_FIELDS = [
  "email",
  "password",
  "displayName",
  "birthdate",
  "acceptedSocialContract",
] as const;

const SIGN_UP_FIELD_SET: ReadonlySet<string> = new Set(SIGN_UP_FIELDS);

/**
 * Fixed app Social Contract (spec.md §7.5). A blank line starts a new paragraph.
 * Sign-up shows this in a popup.
 */
export const APP_SOCIAL_CONTRACT_TEXT = `Micah 6:8 says, \"He has shown you, O man, what is good. What does [the LORD] require of you, but to act justly, to love mercy, and to walk humbly with your God?\"

At Qara, we ask the same of our community. Treat others with respect and fairness, show kindness and forgiveness, and respond with openness and humility. Everyone here is learning and growing, and we want to learn and grow together in a safe and welcoming environment.

Put another way, in the words of Jesus: \"Love one another.\" (John 13:34). By agreeing to this social contract, you promise to uphold these values to the best of your ability. We all make mistakes sometimes, and that's part of growth, but if you are found to have a pattern of interaction that is harmful to others on the platform, you will be in violation of this social contract and may be removed.

We don't want to do that. We really don't. So please: be kind, be respectful, and have fun!

Blessings,
the Qara team`;

/**
 * Shown until the person opens the Social Contract popup.
 */
export const SOCIAL_CONTRACT_READ_HINT =
  "Open the Social Contract before accepting.";

/**
 * Paragraphs of the app Social Contract. A blank line starts a new paragraph.
 */
export function socialContractParagraphs(
  text: string = APP_SOCIAL_CONTRACT_TEXT,
): readonly string[] {
  return text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0);
}

/**
 * Next checkbox value. The box turns on only after the contract popup has
 * been opened, and it can turn off at any time.
 */
export function toggleContractAcceptance(
  accepted: boolean,
  hasOpenedContract: boolean,
): boolean {
  if (accepted) {
    return false;
  }
  return hasOpenedContract;
}

/**
 * Messages the sign-up form shows. Auth's own failure stays generic because
 * the trigger error does not say which rule failed.
 */
export const SIGN_UP_MESSAGES = {
  underAge: "You must be 13 or older.",
  contract: "Accept the Social Contract to create an account.",
  displayNameFormat:
    "Display name must be 3 to 30 letters, numbers, underscores, or hyphens.",
  displayNameTaken: "That display name is taken.",
  displayNameCheckFailed: "Could not check that display name. Try again.",
  couldNotCreate: "Could not create account.",
  created: "Account created.",
  email: "Enter a valid email address.",
  password: PASSWORD_RULE_MESSAGE,
  invalidBirthdate: "Invalid birthdate.",
} as const;

/**
 * A field on the sign-up form.
 */
export type SignUpField = (typeof SIGN_UP_FIELDS)[number];

/**
 * Values collected from the form, before validation.
 */
export type SignUpFormInput = {
  /** Email address. */
  readonly email: string;
  /** Password. */
  readonly password: string;
  /** Requested display name. */
  readonly displayName: string;
  /** Calendar birthdate, `YYYY-MM-DD`. */
  readonly birthdate: string;
  /** Whether the Social Contract checkbox is checked. */
  readonly acceptedSocialContract: boolean;
};

/**
 * Account fields passed to Auth after validation. The contract flag is only
 * true here; an unchecked box never reaches this type.
 */
export type NewAccount = {
  /** Normalized email address. */
  readonly email: string;
  /** Password. */
  readonly password: string;
  /** Display name that passed the pattern check. */
  readonly displayName: string;
  /** Birthdate, `YYYY-MM-DD`. */
  readonly birthdate: string;
  /** Always true. The trigger stores the acceptance time itself. */
  readonly acceptedSocialContract: true;
};

/**
 * `user_metadata` keys the sign-up trigger reads. No other code may read them.
 */
export type SignUpMetadata = {
  /** Display name stored on `profiles`. */
  readonly display_name: string;
  /** Birthdate stored on `profile_private`. */
  readonly birthdate: string;
  /** Must be JSON `true`. The trigger rejects any other value. */
  readonly accepted_social_contract: true;
};

/**
 * Field messages from a rejected sign-up, plus an optional form-level message.
 */
export type SignUpFailure = {
  readonly ok: false;
  /** First message for each invalid field. */
  readonly fieldErrors: Partial<Record<SignUpField, string>>;
  /** Shown when the failure is not tied to one field. */
  readonly formMessage?: string;
};

/**
 * Result of validating or submitting sign-up.
 */
export type SignUpResult = { readonly ok: true } | SignUpFailure;

/**
 * A validated account, or the field errors that blocked it.
 */
export type ParsedSignUp =
  { readonly ok: true; readonly value: NewAccount } | SignUpFailure;

/**
 * Collaborators `submitSignUp` needs. The API layer supplies the Supabase calls.
 */
export type SignUpDependencies = {
  /** True when no profile uses this name, ignoring case. */
  readonly isDisplayNameAvailable: (name: string) => Promise<boolean>;
  /** Creates the Auth user. The database trigger writes both profile rows. */
  readonly createAccount: (account: NewAccount) => Promise<void>;
};

/**
 * Builds the sign-up schema. `today` is UTC, matching `parseBirthdate`.
 */
function createSignUpSchema(today: Date = new Date()) {
  return z.object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.email({ error: SIGN_UP_MESSAGES.email })),
    password: z.string().superRefine((value, ctx) => {
      if (!isPasswordValid(value)) {
        ctx.addIssue({ code: "custom", message: SIGN_UP_MESSAGES.password });
      }
    }),
    displayName: z.string().trim().regex(DISPLAY_NAME_PATTERN, {
      error: SIGN_UP_MESSAGES.displayNameFormat,
    }),
    birthdate: z
      .string()
      .trim()
      .superRefine((value, ctx) => {
        validateBirthdate(value, today, ctx);
      }),
    acceptedSocialContract: z.literal(true, {
      error: SIGN_UP_MESSAGES.contract,
    }),
  });
}

/**
 * Validates a sign-up form. Does not call Auth or check whether the name is taken.
 */
export function parseSignUp(
  input: SignUpFormInput,
  today: Date = new Date(),
): ParsedSignUp {
  const parsed = createSignUpSchema(today).safeParse(input);
  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };
  }

  return {
    ok: true,
    value: {
      email: parsed.data.email,
      password: parsed.data.password,
      displayName: parsed.data.displayName,
      birthdate: parsed.data.birthdate,
      acceptedSocialContract: parsed.data.acceptedSocialContract,
    },
  };
}

/**
 * Maps a validated account to the metadata object `private.handle_new_user` reads.
 */
export function toSignUpMetadata(account: NewAccount): SignUpMetadata {
  return {
    display_name: account.displayName,
    birthdate: account.birthdate,
    accepted_social_contract: account.acceptedSocialContract,
  };
}

/**
 * Validates, checks the display name, then creates the account.
 * A failed check or a failed create does not call the next step.
 */
export async function submitSignUp(
  input: SignUpFormInput,
  deps: SignUpDependencies,
  today: Date = new Date(),
): Promise<SignUpResult> {
  const parsed = parseSignUp(input, today);
  if (!parsed.ok) {
    return parsed;
  }

  let available: boolean;
  try {
    available = await deps.isDisplayNameAvailable(parsed.value.displayName);
  } catch (error: unknown) {
    return nameCheckFailure(error);
  }

  if (!available) {
    return {
      ok: false,
      fieldErrors: { displayName: SIGN_UP_MESSAGES.displayNameTaken },
    };
  }

  try {
    await deps.createAccount(parsed.value);
  } catch (error: unknown) {
    return creationFailure(error);
  }

  return { ok: true };
}

/**
 * Rejects a birthdate the trigger would reject, using the same age rules as the database.
 */
function validateBirthdate(
  value: string,
  today: Date,
  ctx: z.RefinementCtx,
): void {
  try {
    parseBirthdate(value, today);
  } catch (error: unknown) {
    ctx.addIssue({
      code: "custom",
      message:
        error instanceof Error
          ? error.message
          : SIGN_UP_MESSAGES.invalidBirthdate,
    });
    return;
  }

  if (!isOldEnoughToJoin(value, today)) {
    ctx.addIssue({ code: "custom", message: SIGN_UP_MESSAGES.underAge });
  }
}

/**
 * Keeps the first Zod message for each form field.
 */
function fieldErrorsFrom(
  error: z.ZodError,
): Partial<Record<SignUpField, string>> {
  const fieldErrors: Partial<Record<SignUpField, string>> = {};

  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field !== "string" || !isSignUpField(field)) {
      continue;
    }
    if (!fieldErrors[field]) {
      fieldErrors[field] = issue.message;
    }
  }

  return fieldErrors;
}

/**
 * True when `value` is one of the sign-up form fields.
 */
function isSignUpField(value: string): value is SignUpField {
  return SIGN_UP_FIELD_SET.has(value);
}

/**
 * The availability check failed, so the form does not guess whether the name is free.
 */
function nameCheckFailure(_error: unknown): SignUpFailure {
  return {
    ok: false,
    fieldErrors: {},
    formMessage: SIGN_UP_MESSAGES.displayNameCheckFailed,
  };
}

/**
 * Auth reports every trigger failure as one database error. Keep the message generic.
 */
function creationFailure(_error: unknown): SignUpFailure {
  return {
    ok: false,
    fieldErrors: {},
    formMessage: SIGN_UP_MESSAGES.couldNotCreate,
  };
}
