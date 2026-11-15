/**
 * A facilitation request failed. The message is safe to show on screen.
 */
export class FacilitationRequestError extends Error {
  /**
   * Creates the error with a user-facing message.
   */
  constructor(message: string) {
    super(message);
    this.name = "FacilitationRequestError";
  }
}
