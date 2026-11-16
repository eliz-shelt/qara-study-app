/**
 * Shown when sign-out cannot finish and a session is still present.
 */
export const SIGN_OUT_MESSAGES = {
  signOut: "Sign Out",
  signingOut: "Signing Out…",
  couldNotSignOut: "Could not sign out. Try again.",
} as const;

/**
 * Sign-out failed and the local session is still present.
 */
export class SignOutError extends Error {
  /**
   * Creates the error with the user-facing message.
   */
  constructor() {
    super(SIGN_OUT_MESSAGES.couldNotSignOut);
    this.name = "SignOutError";
  }
}
