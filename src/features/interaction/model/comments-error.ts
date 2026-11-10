/**
 * A comment request failed. The message is safe to show on screen.
 */
export class CommentsRequestError extends Error {
  /**
   * Creates the error with a user-facing message.
   *
   * @param message - Text the screen can show.
   */
  constructor(message: string) {
    super(message);
    this.name = "CommentsRequestError";
  }
}
