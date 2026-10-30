import { useRef, useState } from "react";

import { signInAccount, signOutAccount, signUpAccount } from "./api";
import {
  parseSignIn,
  SIGN_IN_MESSAGES,
  type SignInFailure,
  type SignInFormInput,
  type SignInResult,
} from "./model/sign-in";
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

/**
 * Sign-in action exposed to the screen.
 */
export type UseSignIn = {
  /** True while a sign-in request is in flight. */
  readonly isSubmitting: boolean;
  /** Validates and signs in. A second call joins the first request. */
  readonly submit: (input: SignInFormInput) => Promise<SignInResult>;
};

/**
 * Submits the sign-in form.
 *
 * This does not use a TanStack mutation. The mutation cache would keep the
 * password in the root query client after the screen unmounts.
 */
export function useSignIn(): UseSignIn {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inFlight = useRef<Promise<SignInResult> | null>(null);

  /** Starts a sign-in, or returns the request already in flight. */
  function submit(input: SignInFormInput): Promise<SignInResult> {
    const parsed = parseSignIn(input);
    if (!parsed.ok) {
      return Promise.resolve(parsed);
    }

    if (inFlight.current) {
      return inFlight.current;
    }

    setIsSubmitting(true);
    const request = signInAccount(input)
      .catch((error: unknown) => genericSignInFailure(error))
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
function genericSignInFailure(_error: unknown): SignInFailure {
  return {
    ok: false,
    fieldErrors: {},
    formMessage: SIGN_IN_MESSAGES.couldNotSignIn,
  };
}

/**
 * Sign-out action exposed to the studies screen.
 */
export type UseSignOut = {
  /** True while a sign-out request is in flight. */
  readonly isSubmitting: boolean;
  /** Signs out. Rejects when the session remains. */
  readonly submit: () => Promise<void>;
};

/**
 * Signs the current user out. The screen shows the failure message.
 */
export function useSignOut(): UseSignOut {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inFlight = useRef<Promise<void> | null>(null);

  /** Starts sign-out, or returns the request already in flight. */
  function submit(): Promise<void> {
    if (inFlight.current) {
      return inFlight.current;
    }

    setIsSubmitting(true);
    const request = signOutAccount().finally(() => {
      inFlight.current = null;
      setIsSubmitting(false);
    });
    inFlight.current = request;
    return request;
  }

  return { isSubmitting, submit };
}
