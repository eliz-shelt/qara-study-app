/**
 * A studies request failed. The message is safe to show on screen.
 */
export class StudiesRequestError extends Error {
  /**
   * Creates the error with a user-facing message.
   */
  constructor(message: string) {
    super(message);
    this.name = "StudiesRequestError";
  }
}
