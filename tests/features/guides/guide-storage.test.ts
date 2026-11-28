import {
  GUIDE_STORE_MESSAGES,
  GuideStoreError,
  guidesStorageKey,
  readSeenGuides,
  writeSeenGuides,
  type GuideStorage,
} from "../../../src/features/guides/model/guide-storage";

const USER_ID = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";

/**
 * An in-memory store. `fail` rejects both operations.
 *
 * @param fail - When true, both operations reject.
 * @returns The store and the values it holds.
 */
function memoryStorage(fail = false): GuideStorage & {
  readonly values: Map<string, string>;
} {
  const values = new Map<string, string>();
  return {
    values,
    getItem(key: string) {
      if (fail) {
        return Promise.reject(new Error("disk"));
      }
      return Promise.resolve(values.get(key) ?? null);
    },
    setItem(key: string, value: string) {
      if (fail) {
        return Promise.reject(new Error("disk"));
      }
      values.set(key, value);
      return Promise.resolve();
    },
  };
}

describe("guidesStorageKey", () => {
  it("keys one account in lower case", () => {
    expect(guidesStorageKey(USER_ID.toUpperCase())).toBe(
      `qara.guides.${USER_ID}`,
    );
  });

  it("rejects an id that is not an account id", () => {
    expect(guidesStorageKey("../other")).toBeNull();
    expect(guidesStorageKey("")).toBeNull();
  });
});

describe("readSeenGuides", () => {
  it("returns nothing when the account has no saved list", async () => {
    await expect(readSeenGuides(memoryStorage(), USER_ID)).resolves.toEqual([]);
  });

  it("returns nothing for corrupt JSON", async () => {
    const storage = memoryStorage();
    storage.values.set(`qara.guides.${USER_ID}`, "nope");
    await expect(readSeenGuides(storage, USER_ID)).resolves.toEqual([]);
  });

  it("throws when the store fails", async () => {
    await expect(readSeenGuides(memoryStorage(true), USER_ID)).rejects.toEqual(
      expect.objectContaining({
        name: "GuideStoreError",
        message: GUIDE_STORE_MESSAGES.couldNotRead,
      }),
    );
  });

  it("throws when the account id is unusable", async () => {
    await expect(
      readSeenGuides(memoryStorage(), "nope"),
    ).rejects.toBeInstanceOf(GuideStoreError);
  });
});

describe("writeSeenGuides", () => {
  it("saves a list the next read can load", async () => {
    const storage = memoryStorage();
    await writeSeenGuides(storage, USER_ID, ["arrival", "create-study"]);
    await expect(readSeenGuides(storage, USER_ID)).resolves.toEqual([
      "arrival",
      "create-study",
    ]);
  });

  it("throws when the store fails and leaves the previous value", async () => {
    const storage = memoryStorage();
    await writeSeenGuides(storage, USER_ID, ["arrival"]);
    storage.getItem = () => Promise.reject(new Error("disk"));
    storage.setItem = () => Promise.reject(new Error("disk"));
    await expect(
      writeSeenGuides(storage, USER_ID, ["arrival", "join-session"]),
    ).rejects.toMatchObject({ message: GUIDE_STORE_MESSAGES.couldNotSave });
    storage.getItem = (key: string) =>
      Promise.resolve(storage.values.get(key) ?? null);
    await expect(readSeenGuides(storage, USER_ID)).resolves.toEqual([
      "arrival",
    ]);
  });
});
