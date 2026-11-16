import { z } from "zod";

const SIGN_IN_FIELDS = ["email", "password"] as const;

const SIGN_IN_FIELD_SET: ReadonlySet<string> = new Set(SIGN_IN_FIELDS);

/**
 * Auth's code for a wrong email or password. The form uses one message for both.
 */
const INVALID_CREDENTIALS = "invalid_credentials";

/**
 * Messages the sign-in form shows. Auth's own text stays off the screen.
 */
export const SIGN_IN_MESSAGES = {
  welcome: "We're glad you're here.",
  email: "Enter a valid email address.",
  password: "Enter your password.",
  invalidCredentials: "That email and password don't match. Try again.",
  couldNotSignIn: "Whoops, something went wrong. Try again.",
} as const;

/**
 * A field on the sign-in form.
 */
export type SignInField = (typeof SIGN_IN_FIELDS)[number];

/**
 * Values collected from the form, before validation.
 */
export type SignInFormInput = {
  /** Email address. */
  readonly email: string;
  /** Password. Not trimmed, so a leading space stays part of the password. */
  readonly password: string;
};

/**
 * Email and password passed to Auth after validation.
 */
export type SignInCredentials = {
  /** Normalized email address. */
  readonly email: string;
  /** Password as typed. */
  readonly password: string;
};

/**
 * Field messages from a rejected sign-in, plus an optional form-level message.
 */
export type SignInFailure = {
  readonly ok: false;
  /** First message for each invalid field. */
  readonly fieldErrors: Partial<Record<SignInField, string>>;
  /** Shown when the failure is not tied to one field. */
  readonly formMessage?: string;
};

/**
 * Result of validating or submitting sign-in.
 */
export type SignInResult = { readonly ok: true } | SignInFailure;

/**
 * A validated sign-in, or the field errors that blocked it.
 */
export type ParsedSignIn =
  { readonly ok: true; readonly value: SignInCredentials } | SignInFailure;

/**
 * Collaborators `submitSignIn` needs. The API layer supplies the Auth call.
 */
export type SignInDependencies = {
  /** Creates a session. Throws {@link SignInRequestError} when Auth refuses. */
  readonly signIn: (credentials: SignInCredentials) => Promise<void>;
};

const signInSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: SIGN_IN_MESSAGES.email })),
  password: z.string().refine((value) => value.trim().length > 0, {
    error: SIGN_IN_MESSAGES.password,
  }),
});

/**
 * Failure from Auth during sign-in. The message stays generic so a raw Auth
 * error cannot repeat the email address. The form reads `code` instead.
 */
export class SignInRequestError extends Error {
  /** Auth error code, such as `invalid_credentials`, when Auth sent one. */
  readonly code: string | undefined;

  /**
   * Creates the error. `code` is omitted when Auth did not send one.
   */
  constructor(code?: string) {
    super(SIGN_IN_MESSAGES.couldNotSignIn);
    this.name = "SignInRequestError";
    this.code = code;
  }
}

/**
 * Validates a sign-in form. Does not call Auth.
 * A password that would fail the sign-up rules is still accepted: Auth already
 * stored it, and sign-in must not add a second password policy.
 */
export function parseSignIn(input: SignInFormInput): ParsedSignIn {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };
  }

  return {
    ok: true,
    value: {
      email: parsed.data.email,
      password: parsed.data.password,
    },
  };
}

/**
 * Validates, then signs in. A failed validation does not call Auth.
 */
export async function submitSignIn(
  input: SignInFormInput,
  deps: SignInDependencies,
): Promise<SignInResult> {
  const parsed = parseSignIn(input);
  if (!parsed.ok) {
    return parsed;
  }

  try {
    await deps.signIn(parsed.value);
  } catch (error: unknown) {
    return signInFormFailure(error);
  }

  return { ok: true };
}

/**
 * Keeps the first Zod message for each form field.
 */
function fieldErrorsFrom(
  error: z.ZodError,
): Partial<Record<SignInField, string>> {
  const fieldErrors: Partial<Record<SignInField, string>> = {};

  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field !== "string" || !isSignInField(field)) {
      continue;
    }
    if (!fieldErrors[field]) {
      fieldErrors[field] = issue.message;
    }
  }

  return fieldErrors;
}

/**
 * True when `value` is one of the sign-in form fields.
 */
function isSignInField(value: string): value is SignInField {
  return SIGN_IN_FIELD_SET.has(value);
}

/**
 * Maps an Auth failure to a form message. Any other thrown value stays generic.
 */
function signInFormFailure(error: unknown): SignInFailure {
  const invalidCredentials =
    error instanceof SignInRequestError && error.code === INVALID_CREDENTIALS;

  return {
    ok: false,
    fieldErrors: {},
    formMessage: invalidCredentials
      ? SIGN_IN_MESSAGES.invalidCredentials
      : SIGN_IN_MESSAGES.couldNotSignIn,
  };
}
