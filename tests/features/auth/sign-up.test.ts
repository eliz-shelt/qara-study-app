import {
  isPasswordValid,
  passwordChecks,
} from "../../../src/features/auth/model/password";
import {
  APP_SOCIAL_CONTRACT_TEXT,
  parseSignUp,
  SIGN_UP_MESSAGES,
  socialContractParagraphs,
  submitSignUp,
  toggleContractAcceptance,
  toSignUpMetadata,
  type SignUpDependencies,
  type SignUpFormInput,
} from "../../../src/features/auth/model/sign-up";

const TODAY = new Date("2026-10-28T00:00:00Z");

/**
 * A form that passes every rule on {@link TODAY}.
 */
function validInput(overrides: Partial<SignUpFormInput> = {}): SignUpFormInput {
  return {
    email: "Ada@Example.com",
    password: "Secret12",
    displayName: "Ada_Lovelace",
    birthdate: "2001-10-28",
    acceptedSocialContract: true,
    ...overrides,
  };
}

/**
 * Dependencies that record calls and succeed unless a test replaces them.
 */
function deps(
  overrides: Partial<SignUpDependencies> = {},
): SignUpDependencies & {
  readonly calls: string[];
} {
  const calls: string[] = [];
  return {
    calls,
    isDisplayNameAvailable: (name) => {
      calls.push(`check:${name}`);
      return Promise.resolve(true);
    },
    createAccount: (account) => {
      calls.push(`create:${account.email}`);
      return Promise.resolve();
    },
    ...overrides,
  };
}

describe("parseSignUp", () => {
  it("normalizes a valid adult", () => {
    const parsed = parseSignUp(validInput(), TODAY);

    expect(parsed).toEqual({
      ok: true,
      value: {
        email: "ada@example.com",
        password: "Secret12",
        displayName: "Ada_Lovelace",
        birthdate: "2001-10-28",
        acceptedSocialContract: true,
      },
    });
  });

  it("accepts someone who turns 13 today", () => {
    const parsed = parseSignUp(validInput({ birthdate: "2013-10-28" }), TODAY);

    expect(parsed.ok).toBe(true);
  });

  it("rejects under 13", () => {
    const parsed = parseSignUp(validInput({ birthdate: "2013-10-29" }), TODAY);

    expect(parsed).toMatchObject({
      ok: false,
      fieldErrors: { birthdate: SIGN_UP_MESSAGES.underAge },
    });
  });

  it("rejects an invalid or future birthdate", () => {
    expect(
      parseSignUp(validInput({ birthdate: "2010-02-30" }), TODAY),
    ).toMatchObject({
      ok: false,
      fieldErrors: { birthdate: "Invalid birthdate." },
    });
    expect(
      parseSignUp(validInput({ birthdate: "2026-10-29" }), TODAY),
    ).toMatchObject({
      ok: false,
      fieldErrors: { birthdate: "Birthdate cannot be in the future." },
    });
    expect(parseSignUp(validInput({ birthdate: "" }), TODAY)).toMatchObject({
      ok: false,
      fieldErrors: { birthdate: "Birthdate is required." },
    });
  });

  it("rejects an unchecked Social Contract", () => {
    const parsed = parseSignUp(
      validInput({ acceptedSocialContract: false }),
      TODAY,
    );

    expect(parsed).toMatchObject({
      ok: false,
      fieldErrors: { acceptedSocialContract: SIGN_UP_MESSAGES.contract },
    });
  });

  it("rejects a display name outside the pattern", () => {
    expect(parseSignUp(validInput({ displayName: "Ad" }), TODAY)).toMatchObject(
      {
        ok: false,
        fieldErrors: { displayName: SIGN_UP_MESSAGES.displayNameFormat },
      },
    );
    expect(
      parseSignUp(validInput({ displayName: "bad name" }), TODAY),
    ).toMatchObject({
      ok: false,
      fieldErrors: { displayName: SIGN_UP_MESSAGES.displayNameFormat },
    });
    expect(
      parseSignUp(validInput({ displayName: "a".repeat(31) }), TODAY),
    ).toMatchObject({
      ok: false,
      fieldErrors: { displayName: SIGN_UP_MESSAGES.displayNameFormat },
    });
  });

  it("trims a display name before the pattern check", () => {
    const parsed = parseSignUp(validInput({ displayName: "  Ada  " }), TODAY);

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.displayName).toBe("Ada");
    }
  });

  it("rejects a password that is missing a required character", () => {
    const parsed = parseSignUp(validInput({ password: "secret1" }), TODAY);

    expect(parsed).toMatchObject({
      ok: false,
      fieldErrors: { password: SIGN_UP_MESSAGES.password },
    });
    expect(isPasswordValid("secret1")).toBe(false);
  });

  it("rejects a short password and an invalid email", () => {
    const parsed = parseSignUp(
      validInput({ email: "not-an-email", password: "short" }),
      TODAY,
    );

    expect(parsed).toMatchObject({
      ok: false,
      fieldErrors: {
        email: SIGN_UP_MESSAGES.email,
        password: SIGN_UP_MESSAGES.password,
      },
    });
  });

  it("reports under 13 and an unchecked contract together", () => {
    const parsed = parseSignUp(
      validInput({
        birthdate: "2013-10-29",
        acceptedSocialContract: false,
      }),
      TODAY,
    );

    expect(parsed).toMatchObject({
      ok: false,
      fieldErrors: {
        birthdate: SIGN_UP_MESSAGES.underAge,
        acceptedSocialContract: SIGN_UP_MESSAGES.contract,
      },
    });
  });
});

describe("passwordChecks", () => {
  it("lists every rule as unmet for an empty password", () => {
    expect(passwordChecks("").map((check) => check.met)).toEqual([
      false,
      false,
      false,
      false,
    ]);
    expect(isPasswordValid("")).toBe(false);
  });

  it("marks length and uppercase unmet for the original weak password", () => {
    const checks = Object.fromEntries(
      passwordChecks("secret1").map((check) => [check.id, check.met]),
    );

    expect(checks).toEqual({
      length: false,
      lowercase: true,
      uppercase: false,
      digit: true,
    });
  });

  it("accepts a password with length, both cases, and a number", () => {
    expect(passwordChecks("Secret12").every((check) => check.met)).toBe(true);
    expect(isPasswordValid("Secret12")).toBe(true);
  });
});

describe("toSignUpMetadata", () => {
  it("uses the trigger's metadata keys", () => {
    const parsed = parseSignUp(validInput(), TODAY);
    if (!parsed.ok) {
      throw new Error("expected a valid account");
    }

    expect(toSignUpMetadata(parsed.value)).toEqual({
      display_name: "Ada_Lovelace",
      birthdate: "2001-10-28",
      accepted_social_contract: true,
    });
  });
});

describe("submitSignUp", () => {
  it("checks the name and then creates the account", async () => {
    const collaborators = deps();

    await expect(
      submitSignUp(validInput(), collaborators, TODAY),
    ).resolves.toEqual({
      ok: true,
    });
    expect(collaborators.calls).toEqual([
      "check:Ada_Lovelace",
      "create:ada@example.com",
    ]);
  });

  it("does not create an account when validation fails", async () => {
    const collaborators = deps();

    const result = await submitSignUp(
      validInput({ birthdate: "2013-10-29", acceptedSocialContract: false }),
      collaborators,
      TODAY,
    );

    expect(result.ok).toBe(false);
    expect(collaborators.calls).toEqual([]);
  });

  it("does not create an account when the display name is taken", async () => {
    const collaborators = deps({
      isDisplayNameAvailable: () => Promise.resolve(false),
    });

    await expect(
      submitSignUp(validInput(), collaborators, TODAY),
    ).resolves.toEqual({
      ok: false,
      fieldErrors: { displayName: SIGN_UP_MESSAGES.displayNameTaken },
    });
    expect(collaborators.calls).toEqual([]);
  });

  it("returns a generic message when create fails", async () => {
    const collaborators = deps({
      createAccount: () =>
        Promise.reject(new Error("Database error saving new user")),
    });

    await expect(
      submitSignUp(validInput(), collaborators, TODAY),
    ).resolves.toEqual({
      ok: false,
      fieldErrors: {},
      formMessage: SIGN_UP_MESSAGES.couldNotCreate,
    });
  });

  it("does not create an account when the name check fails", async () => {
    let created = false;
    const collaborators = deps({
      isDisplayNameAvailable: () => Promise.reject(new Error("offline")),
      createAccount: () => {
        created = true;
        return Promise.resolve();
      },
    });

    await expect(
      submitSignUp(validInput(), collaborators, TODAY),
    ).resolves.toEqual({
      ok: false,
      fieldErrors: {},
      formMessage: SIGN_UP_MESSAGES.displayNameCheckFailed,
    });
    expect(created).toBe(false);
  });
});

describe("APP_SOCIAL_CONTRACT_TEXT", () => {
  it("states the spec's three rules", () => {
    expect(APP_SOCIAL_CONTRACT_TEXT).toContain("respect");
    expect(APP_SOCIAL_CONTRACT_TEXT).toContain("kindness");
    expect(APP_SOCIAL_CONTRACT_TEXT).toContain("fair treatment");
  });
});

describe("socialContractParagraphs", () => {
  it("keeps a single paragraph and splits blank lines", () => {
    expect(socialContractParagraphs("One paragraph.")).toEqual([
      "One paragraph.",
    ]);
    expect(
      socialContractParagraphs("First rule.\n\nSecond rule.\n\n\nThird."),
    ).toEqual(["First rule.", "Second rule.", "Third."]);
  });
});

describe("toggleContractAcceptance", () => {
  it("stays unchecked until the contract has been opened", () => {
    expect(toggleContractAcceptance(false, false)).toBe(false);
    expect(toggleContractAcceptance(false, true)).toBe(true);
  });

  it("can be cleared after it is checked", () => {
    expect(toggleContractAcceptance(true, true)).toBe(false);
    expect(toggleContractAcceptance(true, false)).toBe(false);
  });
});
