import * as Linking from "expo-linking";
import { Platform } from "react-native";

import { getSupabase } from "../../lib/supabase";
import { SignInRequestError, submitSignIn } from "./model/sign-in";
import type {
  SignInCredentials,
  SignInFormInput,
  SignInResult,
} from "./model/sign-in";
import { SignOutError } from "./model/sign-out";
import {
  FORGOT_PASSWORD_MESSAGES,
  clearPasswordRecovery,
  isHiddenRecoveryError,
  markPasswordRecovery,
  RESET_PASSWORD_MESSAGES,
  RESET_PASSWORD_PATH,
  resetPasswordRedirectUrl,
  submitForgotPassword,
  submitNewPassword,
} from "./model/password-recovery";
import type {
  ForgotPasswordFormInput,
  ForgotPasswordResult,
  NewPasswordResult,
} from "./model/password-recovery";
import {
  SIGN_UP_MESSAGES,
  submitSignUp,
  toSignUpMetadata,
} from "./model/sign-up";
import type {
  NewAccount,
  SignUpFormInput,
  SignUpResult,
} from "./model/sign-up";

/**
 * Signs in with the form values. Field errors and Auth failures come back as
 * a result. An unexpected client failure still rejects.
 */
export function signInAccount(input: SignInFormInput): Promise<SignInResult> {
  return submitSignIn(input, { signIn: signInWithPassword });
}

/**
 * Ends the session on this device and revokes the refresh token.
 * Resolves when the local session is gone. Throws {@link SignOutError} when
 * Auth reports a failure and this device still has a session.
 */
export async function signOutAccount(): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.auth.signOut();
  if (!error) {
    return;
  }

  const { data, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || data.session) {
    throw new SignOutError();
  }
}

/**
 * Calls `signInWithPassword`. A missing session is a failure even when Auth
 * returns a user, which happens when email confirmation is still required.
 */
async function signInWithPassword(
  credentials: SignInCredentials,
): Promise<void> {
  const { data, error } = await getSupabase().auth.signInWithPassword({
    email: credentials.email,
    password: credentials.password,
  });

  if (error || !data.session) {
    throw new SignInRequestError(error?.code);
  }
}

/**
 * Creates an account from the sign-up form.
 * The client never inserts profile rows. `private.handle_new_user` does that,
 * or it rolls the Auth user back.
 */
export function signUpAccount(input: SignUpFormInput): Promise<SignUpResult> {
  return submitSignUp(input, {
    isDisplayNameAvailable,
    createAccount,
  });
}

/**
 * Asks Postgres whether the display name is free. Throws when the check cannot be completed.
 */
async function isDisplayNameAvailable(name: string): Promise<boolean> {
  const { data, error } = await getSupabase().rpc("is_display_name_available", {
    name,
  });

  if (error || typeof data !== "boolean") {
    throw new Error(SIGN_UP_MESSAGES.displayNameCheckFailed);
  }

  return data;
}

/**
 * Calls `signUp` with the trigger's metadata. Throws when Auth does not create a user.
 */
async function createAccount(account: NewAccount): Promise<void> {
  const { data, error } = await getSupabase().auth.signUp({
    email: account.email,
    password: account.password,
    options: {
      data: toSignUpMetadata(account),
    },
  });

  if (error || !data.user) {
    throw new Error(SIGN_UP_MESSAGES.couldNotCreate);
  }
}

/**
 * Sends a recovery link. An unknown account is returned as success so the
 * screen does not say the address is missing.
 */
export function requestPasswordReset(
  input: ForgotPasswordFormInput,
): Promise<ForgotPasswordResult> {
  return submitForgotPassword(input, { sendResetEmail });
}

/**
 * Saves a new password on the recovery session.
 */
export async function saveNewPassword(
  password: string,
): Promise<NewPasswordResult> {
  const result = await submitNewPassword(password, { updatePassword });
  if (result.ok) {
    clearPasswordRecovery();
  }
  return result;
}

/**
 * Subscribes to a recovery session. Calls `onRecovery` when Auth emits one.
 * Returns an unsubscribe function.
 */
export function subscribeToPasswordRecovery(
  onRecovery: () => void,
): () => void {
  const { data } = getSupabase().auth.onAuthStateChange((event) => {
    if (event === "PASSWORD_RECOVERY") {
      markPasswordRecovery();
      onRecovery();
    }
  });
  return () => {
    data.subscription.unsubscribe();
  };
}

/**
 * Exchanges a recovery code for a session. Returns false when Auth refuses.
 */
export async function exchangeRecoveryCode(code: string): Promise<boolean> {
  const { error } = await getSupabase().auth.exchangeCodeForSession(code);
  if (error) {
    return false;
  }
  markPasswordRecovery();
  return true;
}

/**
 * Calls `resetPasswordForEmail`. Throws when the failure can be retried.
 */
async function sendResetEmail(email: string): Promise<void> {
  const redirectTo = resetPasswordRedirectUrl({
    platform: Platform.OS === "web" ? "web" : "native",
    webOrigin: Platform.OS === "web" ? window.location.origin : "",
    nativeUrl: Linking.createURL(RESET_PASSWORD_PATH),
  });
  const { error } = await getSupabase().auth.resetPasswordForEmail(email, {
    redirectTo,
  });
  if (error && !isHiddenRecoveryError(error.code)) {
    throw new Error(FORGOT_PASSWORD_MESSAGES.couldNotSend);
  }
}

/**
 * Calls `updateUser`. Throws when Auth does not store the password.
 */
async function updatePassword(password: string): Promise<void> {
  const { data, error } = await getSupabase().auth.updateUser({ password });
  if (error || !data.user) {
    throw new Error(RESET_PASSWORD_MESSAGES.couldNotSave);
  }
}
