import { useRef, useState } from "react";

import { signUpAccount } from "./api";
import {
  parseSignUp,
  SIGN_UP_MESSAGES,
  type SignUpFailure,
  type SignUpFormInput,
  type SignUpResult,
} from "./model/sign-up";

/**
 * Sign-up action exposed to the screen.
 */
export type UseSignUp = {
  /** True while a create request is in flight. */
  readonly isSubmitting: boolean;
  /** Validates and creates the account. A second call joins the first request. */
  readonly submit: (input: SignUpFormInput) => Promise<SignUpResult>;
};

/**
 * Submits the sign-up form.
 *
 * This does not use a TanStack mutation. The mutation cache would keep the
 * password in the root query client after the screen unmounts.
 */
export function useSignUp(): UseSignUp {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inFlight = useRef<Promise<SignUpResult> | null>(null);

  /** Starts a sign-up, or returns the request already in flight. */
  function submit(input: SignUpFormInput): Promise<SignUpResult> {
    const parsed = parseSignUp(input);
    if (!parsed.ok) {
      return Promise.resolve(parsed);
    }

    if (inFlight.current) {
      return inFlight.current;
    }

    setIsSubmitting(true);
    const request = signUpAccount(input)
      .catch((error: unknown) => genericFailure(error))
      .finally(() => {
        inFlight.current = null;
        setIsSubmitting(false);
      });
    inFlight.current = request;
    return request;
  }

  return { isSubmitting, submit };
}

/**
 * Unexpected failures stay generic. The raw error can repeat the email address.
 */
function genericFailure(_error: unknown): SignUpFailure {
  return {
    ok: false,
    fieldErrors: {},
    formMessage: SIGN_UP_MESSAGES.couldNotCreate,
  };
}
