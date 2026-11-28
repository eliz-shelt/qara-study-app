import { parseSeenGuides, serializeSeenGuides, type GuideId } from "./guides";

/**
 * Messages for a failed read or save. The screen can show them.
 * A failed read hides introductions for this visit so a storage problem
 * does not repeat the cards on every navigation.
 */
export const GUIDE_STORE_MESSAGES = {
  couldNotRead: "Could not read the introduction. Try again.",
  couldNotSave: "Could not save the introduction. Try again.",
} as const;

/**
 * The device store for dismissed introductions. AsyncStorage matches this.
 */
export type GuideStorage = {
  /**
   * Reads one key.
   *
   * @param key - Storage key.
   * @returns The stored string, or null.
   */
  getItem(key: string): Promise<string | null>;
  /**
   * Writes one key.
   *
   * @param key - Storage key.
   * @param value - JSON to store.
   */
  setItem(key: string, value: string): Promise<void>;
};

/**
 * A read or save of the seen list failed. The message is safe to show.
 */
export class GuideStoreError extends Error {
  /**
   * Creates the error with a user-facing message.
   *
   * @param message - What the person can do next.
   */
  constructor(message: string) {
    super(message);
    this.name = "GuideStoreError";
  }
}

const USER_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Storage key for one account. Null when `userId` is not an Auth user id,
 * so one account cannot write into another's key.
 *
 * @param userId - The signed-in user id.
 * @returns The key, or null.
 */
export function guidesStorageKey(userId: string): string | null {
  if (!USER_ID.test(userId)) {
    return null;
  }
  return `qara.guides.${userId.toLowerCase()}`;
}

/**
 * Loads the introductions this account has dismissed.
 *
 * @param storage - Device store.
 * @param userId - The signed-in user id.
 * @returns The seen ids. A missing key is an empty list.
 * @throws {GuideStoreError} When the id is unusable or the store fails.
 */
export async function readSeenGuides(
  storage: GuideStorage,
  userId: string,
): Promise<readonly GuideId[]> {
  const key = requireKey(userId, GUIDE_STORE_MESSAGES.couldNotRead);
  let raw: string | null;
  try {
    raw = await storage.getItem(key);
  } catch {
    throw new GuideStoreError(GUIDE_STORE_MESSAGES.couldNotRead);
  }
  return parseSeenGuides(raw);
}

/**
 * Saves the introductions this account has dismissed.
 *
 * @param storage - Device store.
 * @param userId - The signed-in user id.
 * @param seen - The full seen list to store.
 * @throws {GuideStoreError} When the id is unusable or the store fails.
 */
export async function writeSeenGuides(
  storage: GuideStorage,
  userId: string,
  seen: readonly GuideId[],
): Promise<void> {
  const key = requireKey(userId, GUIDE_STORE_MESSAGES.couldNotSave);
  try {
    await storage.setItem(key, serializeSeenGuides(seen));
  } catch {
    throw new GuideStoreError(GUIDE_STORE_MESSAGES.couldNotSave);
  }
}

/**
 * Resolves the storage key or throws the message for this operation.
 *
 * @param userId - The signed-in user id.
 * @param message - The message for a rejected id.
 * @returns The storage key.
 * @throws {GuideStoreError} When `userId` is not an Auth user id.
 */
function requireKey(userId: string, message: string): string {
  const key = guidesStorageKey(userId);
  if (key === null) {
    throw new GuideStoreError(message);
  }
  return key;
}
