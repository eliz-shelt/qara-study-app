import {
  planDisplayNameChange,
  PROFILE_MESSAGES,
  ProfileRequestError,
  submitDisplayNameChange,
} from "../../../src/features/profile/model/edit-profile";
import type { SaveDisplayNameDependencies } from "../../../src/features/profile/model/edit-profile";

const CURRENT = "Ada_Lovelace";

/**
 * PostgREST shape for a display name that lost a race.
 */
class UniqueNameError extends Error {
  /** Postgres unique_violation. */
  readonly code = "23505";

  /**
   * Creates the rejection the save path recognizes.
   */
  constructor() {
    super("duplicate key");
    this.name = "UniqueNameError";
  }
}

/**
 * Dependencies that record the calls a save makes.
 */
function deps(
  overrides: Partial<SaveDisplayNameDependencies> = {},
): SaveDisplayNameDependencies & {
  readonly calls: { available: string[]; updated: string[] };
} {
  const calls = { available: [] as string[], updated: [] as string[] };
  return {
    calls,
    isDisplayNameAvailable: (name) => {
      calls.available.push(name);
      return Promise.resolve(true);
    },
    updateDisplayName: (name) => {
      calls.updated.push(name);
      return Promise.resolve();
    },
    ...overrides,
  };
}

describe("planDisplayNameChange", () => {
  it("rejects a name the database would reject", () => {
    expect(planDisplayNameChange(CURRENT, " ab ")).toEqual({
      action: "invalid",
      message: PROFILE_MESSAGES.displayNameFormat,
    });
    expect(planDisplayNameChange(CURRENT, "has space")).toEqual({
      action: "invalid",
      message: PROFILE_MESSAGES.displayNameFormat,
    });
  });

  it("leaves an unchanged name alone", () => {
    expect(planDisplayNameChange(CURRENT, `  ${CURRENT}  `)).toEqual({
      action: "unchanged",
    });
  });

  it("skips the availability check when only the case of this name changes", () => {
    expect(planDisplayNameChange(CURRENT, "ada_lovelace")).toEqual({
      action: "update",
      displayName: "ada_lovelace",
      checkAvailability: false,
    });
  });

  it("checks availability for a different name", () => {
    expect(planDisplayNameChange(CURRENT, "Grace")).toEqual({
      action: "update",
      displayName: "Grace",
      checkAvailability: true,
    });
  });
});

describe("submitDisplayNameChange", () => {
  it("does not call the database for an invalid or unchanged name", async () => {
    const invalid = deps();
    await submitDisplayNameChange(CURRENT, "no", invalid);
    expect(invalid.calls).toEqual({ available: [], updated: [] });

    const same = deps();
    await expect(
      submitDisplayNameChange(CURRENT, CURRENT, same),
    ).resolves.toEqual({
      ok: true,
      displayName: CURRENT,
    });
    expect(same.calls).toEqual({ available: [], updated: [] });
  });

  it("rejects a taken name before writing", async () => {
    const taken = deps({
      isDisplayNameAvailable: () => Promise.resolve(false),
    });
    await expect(
      submitDisplayNameChange(CURRENT, "Grace", taken),
    ).resolves.toEqual({
      ok: false,
      fieldMessage: PROFILE_MESSAGES.displayNameTaken,
    });
    expect(taken.calls.updated).toEqual([]);
  });

  it("updates a case-only change without the availability check", async () => {
    const change = deps();
    await expect(
      submitDisplayNameChange(CURRENT, "ada_lovelace", change),
    ).resolves.toEqual({ ok: true, displayName: "ada_lovelace" });
    expect(change.calls.available).toEqual([]);
    expect(change.calls.updated).toEqual(["ada_lovelace"]);
  });

  it("reports a unique violation as a taken name", async () => {
    const race = deps({
      updateDisplayName: () => Promise.reject(new UniqueNameError()),
    });
    await expect(
      submitDisplayNameChange(CURRENT, "ada_lovelace", race),
    ).resolves.toEqual({
      ok: false,
      fieldMessage: PROFILE_MESSAGES.displayNameTaken,
    });
  });

  it("reports a failed availability check without writing", async () => {
    const failed = deps({
      isDisplayNameAvailable: () => Promise.reject(new Error("offline")),
    });
    await expect(
      submitDisplayNameChange(CURRENT, "Grace", failed),
    ).resolves.toEqual({
      ok: false,
      formMessage: PROFILE_MESSAGES.displayNameCheckFailed,
    });
    expect(failed.calls.updated).toEqual([]);
  });

  it("surfaces a profile request error", async () => {
    const failed = deps({
      updateDisplayName: () =>
        Promise.reject(new ProfileRequestError(PROFILE_MESSAGES.couldNotSave)),
    });
    await expect(
      submitDisplayNameChange(CURRENT, "ada_lovelace", failed),
    ).resolves.toEqual({
      ok: false,
      formMessage: PROFILE_MESSAGES.couldNotSave,
    });
  });
});
