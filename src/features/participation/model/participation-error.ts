/**
 * A participation request failed. The message is safe to show on screen.
 */
export class ParticipationRequestError extends Error {
  /**
   * Creates the error with a user-facing message.
   *
   * @param message - Sentence the screen shows.
   */
  constructor(message: string) {
    super(message);
    this.name = "ParticipationRequestError";
  }
}
