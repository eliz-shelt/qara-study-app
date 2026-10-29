import { getSupabase } from "../../lib/supabase";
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
