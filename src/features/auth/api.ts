import { getSupabase } from "../../lib/supabase";
import { SignInRequestError, submitSignIn } from "./model/sign-in";
import type {
  SignInCredentials,
  SignInFormInput,
  SignInResult,
} from "./model/sign-in";
import { SignOutError } from "./model/sign-out";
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
