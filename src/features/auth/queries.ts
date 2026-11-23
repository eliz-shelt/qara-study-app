import * as Linking from "expo-linking";
import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";

import {
  exchangeRecoveryCode,
  requestPasswordReset,
  saveNewPassword,
  signInAccount,
  signOutAccount,
  signUpAccount,
  subscribeToPasswordRecovery,
} from "./api";
import {
  FORGOT_PASSWORD_MESSAGES,
  hasPasswordRecovery,
  isRecoveryCallback,
  markPasswordRecovery,
  parseForgotPassword,
  parseNewPassword,
  recoveryCode,
  RESET_PASSWORD_MESSAGES,
} from "./model/password-recovery";
import type {
  ForgotPasswordFormInput,
  ForgotPasswordResult,
  NewPasswordResult,
} from "./model/password-recovery";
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
 * Sign-out action exposed to the screen header.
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

/**
 * Where a visit to `/reset-password` is in the recovery check.
 */
export type RecoveryVisit = "checking" | "ready" | "expired";

/**
 * Request-link action exposed to the screen.
 */
export type UseForgotPassword = {
  /** True while the send is in flight. */
  readonly isSubmitting: boolean;
  /** Validates and sends the link. A second call joins the first request. */
  readonly submit: (
    input: ForgotPasswordFormInput,
  ) => Promise<ForgotPasswordResult>;
};

/**
 * Submits the recovery request.
 *
 * This does not use a TanStack mutation. The mutation cache would keep the
 * email in the root query client after the screen unmounts.
 */
export function useForgotPassword(): UseForgotPassword {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inFlight = useRef<Promise<ForgotPasswordResult> | null>(null);

  /** Starts a send, or returns the request already in flight. */
  function submit(
    input: ForgotPasswordFormInput,
  ): Promise<ForgotPasswordResult> {
    const parsed = parseForgotPassword(input);
    if (!parsed.ok) {
      return Promise.resolve(parsed);
    }

    if (inFlight.current) {
      return inFlight.current;
    }

    setIsSubmitting(true);
    const request = requestPasswordReset(input)
      .catch(forgotPasswordFailure)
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
 * New-password action exposed to the screen.
 */
export type UseNewPassword = {
  /** True while the save is in flight. */
  readonly isSubmitting: boolean;
  /** Validates and saves the password. A second call joins the first request. */
  readonly submit: (password: string) => Promise<NewPasswordResult>;
};

/**
 * Submits the new password.
 *
 * This does not use a TanStack mutation. The mutation cache would keep the
 * password in the root query client after the screen unmounts.
 */
export function useNewPassword(): UseNewPassword {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inFlight = useRef<Promise<NewPasswordResult> | null>(null);

  /** Starts a save, or returns the request already in flight. */
  function submit(password: string): Promise<NewPasswordResult> {
    const parsed = parseNewPassword(password);
    if (!parsed.ok) {
      return Promise.resolve(parsed);
    }

    if (inFlight.current) {
      return inFlight.current;
    }

    setIsSubmitting(true);
    const request = saveNewPassword(password)
      .catch(newPasswordFailure)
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
 * Whether this visit may set a new password.
 * A normal signed-in visit stays `expired` and must not call `updateUser`.
 */
export function useRecoveryVisit(): RecoveryVisit {
  const [visit, setVisit] = useState<RecoveryVisit>(() =>
    hasPasswordRecovery() ? "ready" : "checking",
  );

  useEffect(() => {
    let cancelled = false;
    let exchanged = false;

    /** Shows the form once this visit is a recovery. */
    function ready(): void {
      if (!cancelled) {
        setVisit("ready");
      }
    }

    /** Shows the expired link unless the form is already allowed. */
    function expired(): void {
      if (!cancelled) {
        setVisit((current) => (current === "ready" ? current : "expired"));
      }
    }

    if (hasPasswordRecovery()) {
      ready();
    }

    const unsubscribe = subscribeToPasswordRecovery(ready);

    /** Accepts a native recovery URL, or leaves the visit expired. */
    function acceptUrl(url: string | null): void {
      if (!url || !isRecoveryCallback(url)) {
        expired();
        return;
      }
      const code = recoveryCode(url);
      if (!code) {
        markPasswordRecovery();
        ready();
        return;
      }
      if (exchanged) {
        return;
      }
      exchanged = true;
      exchangeRecoveryCode(code)
        .then((accepted) => {
          if (accepted) {
            ready();
            return;
          }
          expired();
        })
        .catch(() => {
          expired();
        });
    }

    let removeLink = (): void => undefined;
    if (Platform.OS === "web") {
      if (!hasPasswordRecovery()) {
        expired();
      }
    } else {
      Linking.getInitialURL()
        .then(acceptUrl)
        .catch(() => {
          expired();
        });
      const subscription = Linking.addEventListener("url", (event) => {
        acceptUrl(event.url);
      });
      removeLink = () => {
        subscription.remove();
      };
    }

    return () => {
      cancelled = true;
      unsubscribe();
      removeLink();
    };
  }, []);

  return visit;
}

/**
 * Unexpected send failures stay on the retry sentence.
 */
function forgotPasswordFailure(_error: unknown): ForgotPasswordResult {
  return {
    ok: false,
    fieldErrors: {},
    formMessage: FORGOT_PASSWORD_MESSAGES.couldNotSend,
  };
}

/**
 * Unexpected save failures stay on the retry sentence.
 */
function newPasswordFailure(_error: unknown): NewPasswordResult {
  return {
    ok: false,
    fieldErrors: {},
    formMessage: RESET_PASSWORD_MESSAGES.couldNotSave,
  };
}
