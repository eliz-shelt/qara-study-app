import { z } from "zod";

import { isPasswordValid, PASSWORD_RULE_MESSAGE } from "./password";

/**
 * Path of the screen that sets a new password.
 */
export const RESET_PASSWORD_PATH = "/reset-password";

const RECOVERY_MARKER = "qara.passwordRecovery";

/**
 * Auth codes that would reveal whether an email has an account.
 * Recovery treats them as a sent link.
 */
const HIDDEN_RECOVERY_CODES: ReadonlySet<string> = new Set(["user_not_found"]);

let recoveryMarked = false;

/**
 * Messages for the request screen.
 */
export const FORGOT_PASSWORD_MESSAGES = {
  adminsOnly:
    "This page is for website admins only. You will not be able to reset your password if you're not a developer. Sorry!",
  email: "Enter a valid email address.",
  sent: "If an account uses that email, we sent a link to choose a new password.",
  couldNotSend: "Could not send the email. Try again.",
} as const;

/**
 * Messages for the new-password screen.
 */
export const RESET_PASSWORD_MESSAGES = {
  password: PASSWORD_RULE_MESSAGE,
  couldNotSave: "Could not save the password. Try again.",
  expired: "This link has expired. Request a new one.",
} as const;

/**
 * Values collected from the request form, before validation.
 */
export type ForgotPasswordFormInput = {
  /** Email address. */
  readonly email: string;
};

/**
 * Field messages from a rejected recovery form, plus an optional form message.
 */
export type RecoveryFailure = {
  readonly ok: false;
  /** First message for each invalid field. */
  readonly fieldErrors: Partial<Record<"email" | "password", string>>;
  /** Shown when the failure is not tied to one field. */
  readonly formMessage?: string;
};

/**
 * Result of asking Auth to send a recovery link.
 */
export type ForgotPasswordResult =
  | {
      readonly ok: true;
      /** Same sentence whether or not an account uses the email. */
      readonly formMessage: typeof FORGOT_PASSWORD_MESSAGES.sent;
    }
  | RecoveryFailure;

/**
 * Result of saving a new password.
 */
export type NewPasswordResult = { readonly ok: true } | RecoveryFailure;

/**
 * Collaborators `submitForgotPassword` needs. The API layer sends the email.
 */
export type ForgotPasswordDependencies = {
  /** Sends the recovery link. Throws when the send can be retried. */
  readonly sendResetEmail: (email: string) => Promise<void>;
};

/**
 * Collaborators `submitNewPassword` needs. The API layer calls Auth.
 */
export type NewPasswordDependencies = {
  /** Stores the new password on the recovery session. */
  readonly updatePassword: (password: string) => Promise<void>;
};

const recoveryEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: FORGOT_PASSWORD_MESSAGES.email }));

/**
 * True when Auth's code would tell the person the email has no account.
 */
export function isHiddenRecoveryError(code: string | undefined): boolean {
  return code !== undefined && HIDDEN_RECOVERY_CODES.has(code);
}

/**
 * Validates the request form. Does not call Auth.
 */
export function parseForgotPassword(
  input: ForgotPasswordFormInput,
):
  | { readonly ok: true; readonly value: { readonly email: string } }
  | RecoveryFailure {
  const parsed = recoveryEmailSchema.safeParse(input.email);
  if (!parsed.success) {
    return {
      ok: false,
      fieldErrors: { email: FORGOT_PASSWORD_MESSAGES.email },
    };
  }
  return { ok: true, value: { email: parsed.data } };
}

/**
 * Validates, then sends the link. A failed validation does not send mail.
 * A hidden account error is still a success.
 */
export async function submitForgotPassword(
  input: ForgotPasswordFormInput,
  deps: ForgotPasswordDependencies,
): Promise<ForgotPasswordResult> {
  const parsed = parseForgotPassword(input);
  if (!parsed.ok) {
    return parsed;
  }

  try {
    await deps.sendResetEmail(parsed.value.email);
  } catch {
    return {
      ok: false,
      fieldErrors: {},
      formMessage: FORGOT_PASSWORD_MESSAGES.couldNotSend,
    };
  }

  return { ok: true, formMessage: FORGOT_PASSWORD_MESSAGES.sent };
}

/**
 * Validates a new password against the sign-up rules. Does not call Auth.
 */
export function parseNewPassword(
  password: string,
): { readonly ok: true; readonly value: string } | RecoveryFailure {
  if (!isPasswordValid(password)) {
    return {
      ok: false,
      fieldErrors: { password: RESET_PASSWORD_MESSAGES.password },
    };
  }
  return { ok: true, value: password };
}

/**
 * Validates, then saves the password. A failed validation does not call Auth.
 */
export async function submitNewPassword(
  password: string,
  deps: NewPasswordDependencies,
): Promise<NewPasswordResult> {
  const parsed = parseNewPassword(password);
  if (!parsed.ok) {
    return parsed;
  }

  try {
    await deps.updatePassword(parsed.value);
  } catch {
    return {
      ok: false,
      fieldErrors: {},
      formMessage: RESET_PASSWORD_MESSAGES.couldNotSave,
    };
  }

  return { ok: true };
}

/**
 * Redirect Auth may send the recovery link to.
 * Web uses the page origin. Native uses the URL `Linking.createURL` built.
 */
export function resetPasswordRedirectUrl(input: {
  /** `web` uses `webOrigin`. Anything else uses `nativeUrl`. */
  readonly platform: "web" | "native";
  /** Origin of the running web app, without a path. */
  readonly webOrigin: string;
  /** Native deep link from `Linking.createURL`. */
  readonly nativeUrl: string;
}): string {
  if (input.platform === "web") {
    const origin = input.webOrigin.replace(/\/+$/, "");
    return `${origin}${RESET_PASSWORD_PATH}`;
  }
  return input.nativeUrl;
}

/**
 * True when `href` is the recovery callback Auth appends to the reset screen.
 * An error in the URL is not a callback.
 */
export function isRecoveryCallback(href: string): boolean {
  const url = parseHref(href);
  if (!url) {
    return false;
  }
  const params = urlParams(url);
  if (params.has("error") || params.has("error_code")) {
    return false;
  }
  if (params.get("type") === "recovery") {
    return true;
  }
  return isResetPath(url) && params.has("code");
}

/**
 * PKCE code on a recovery callback, or null when the URL has none.
 */
export function recoveryCode(href: string): string | null {
  if (!isRecoveryCallback(href)) {
    return null;
  }
  const url = parseHref(href);
  if (!url) {
    return null;
  }
  const code = urlParams(url).get("code");
  return code === "" ? null : code;
}

/**
 * Remembers that this visit came from a recovery link.
 * The reset screen reads the marker after Auth has stripped the URL.
 */
export function markPasswordRecovery(): void {
  recoveryMarked = true;
  writeMarker(true);
}

/**
 * True when this visit came from a recovery link.
 */
export function hasPasswordRecovery(): boolean {
  return recoveryMarked || readMarker();
}

/**
 * Forgets the recovery visit after the new password is saved.
 */
export function clearPasswordRecovery(): void {
  recoveryMarked = false;
  writeMarker(false);
}

/**
 * Parses `href`, or returns null when it is not a URL.
 */
function parseHref(href: string): URL | null {
  try {
    return new URL(href);
  } catch {
    return null;
  }
}

/**
 * Query and hash parameters. Query values win when both name the same key.
 */
function urlParams(url: URL): URLSearchParams {
  const params = new URLSearchParams(
    url.hash.startsWith("#") ? url.hash.slice(1) : "",
  );
  url.searchParams.forEach((value, key) => {
    params.set(key, value);
  });
  return params;
}

/**
 * True when the URL points at the reset screen, including a native scheme
 * whose host is `reset-password`.
 */
function isResetPath(url: URL): boolean {
  const path = url.pathname.replace(/\/+$/, "");
  if (path === RESET_PASSWORD_PATH || path.endsWith(RESET_PASSWORD_PATH)) {
    return true;
  }
  return url.hostname === "reset-password";
}

/**
 * Reads the session marker. Storage can throw in private browsing.
 */
function readMarker(): boolean {
  try {
    return globalThis.sessionStorage?.getItem(RECOVERY_MARKER) === "1";
  } catch {
    return false;
  }
}

/**
 * Writes the session marker. Storage can throw in private browsing.
 */
function writeMarker(present: boolean): void {
  try {
    if (!globalThis.sessionStorage) {
      return;
    }
    if (present) {
      globalThis.sessionStorage.setItem(RECOVERY_MARKER, "1");
      return;
    }
    globalThis.sessionStorage.removeItem(RECOVERY_MARKER);
  } catch {
    // The memory flag still covers this visit when storage is blocked.
  }
}
