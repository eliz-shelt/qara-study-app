import {
  parseSignIn,
  SIGN_IN_MESSAGES,
  SignInRequestError,
  submitSignIn,
  type SignInDependencies,
  type SignInFormInput,
} from "../../../src/features/auth/model/sign-in";

/**
 * A form that passes validation.
 */
function validInput(overrides: Partial<SignInFormInput> = {}): SignInFormInput {
  return {
    email: "Ada@Example.com",
    password: "Secret12",
    ...overrides,
  };
}

/**
 * Dependencies that record the credentials they receive.
 */
function deps(
  signIn: SignInDependencies["signIn"] = () => Promise.resolve(),
): SignInDependencies & { readonly calls: SignInFormInput[] } {
  const calls: SignInFormInput[] = [];
  return {
    calls,
    signIn: (credentials) => {
      calls.push(credentials);
      return signIn(credentials);
    },
  };
}

describe("SIGN_IN_MESSAGES", () => {
  it("welcomes the person and offers another try", () => {
    expect(SIGN_IN_MESSAGES.welcome).toBe("We're glad you're here.");
    expect(SIGN_IN_MESSAGES.invalidCredentials).toBe(
      "That email and password don't match. Try again.",
    );
    expect(SIGN_IN_MESSAGES.couldNotSignIn).toBe(
      "Whoops, something went wrong. Try again.",
    );
  });
});

describe("parseSignIn", () => {
  it("normalizes the email and keeps the password as typed", () => {
    const parsed = parseSignIn(validInput({ password: "  Secret12" }));

    expect(parsed).toEqual({
      ok: true,
      value: {
        email: "ada@example.com",
        password: "  Secret12",
      },
    });
  });

  it("accepts a password that would fail the sign-up rules", () => {
    expect(parseSignIn(validInput({ password: "password" })).ok).toBe(true);
  });

  it("rejects an invalid email", () => {
    const parsed = parseSignIn(validInput({ email: "not-an-email" }));

    expect(parsed).toEqual({
      ok: false,
      fieldErrors: { email: SIGN_IN_MESSAGES.email },
    });
  });

  it("rejects a blank password", () => {
    const parsed = parseSignIn(validInput({ password: "   " }));

    expect(parsed).toEqual({
      ok: false,
      fieldErrors: { password: SIGN_IN_MESSAGES.password },
    });
  });
});

describe("submitSignIn", () => {
  it("signs in with the normalized email", async () => {
    const collaborators = deps();

    await expect(submitSignIn(validInput(), collaborators)).resolves.toEqual({
      ok: true,
    });
    expect(collaborators.calls).toEqual([
      { email: "ada@example.com", password: "Secret12" },
    ]);
  });

  it("does not call Auth when validation fails", async () => {
    const collaborators = deps();

    const result = await submitSignIn(
      validInput({ email: "not-an-email" }),
      collaborators,
    );

    expect(result.ok).toBe(false);
    expect(collaborators.calls).toEqual([]);
  });

  it("uses one message for a wrong email or password", async () => {
    const result = await submitSignIn(
      validInput(),
      deps(() => Promise.reject(new SignInRequestError("invalid_credentials"))),
    );

    expect(result).toEqual({
      ok: false,
      fieldErrors: {},
      formMessage: SIGN_IN_MESSAGES.invalidCredentials,
    });
  });

  it("hides the raw Auth error", async () => {
    const result = await submitSignIn(
      validInput(),
      deps(() =>
        Promise.reject(
          new Error("Invalid login credentials for Ada@Example.com"),
        ),
      ),
    );

    expect(result).toEqual({
      ok: false,
      fieldErrors: {},
      formMessage: SIGN_IN_MESSAGES.couldNotSignIn,
    });
  });

  it("stays generic when Auth sends no code", async () => {
    const result = await submitSignIn(
      validInput(),
      deps(() => Promise.reject(new SignInRequestError())),
    );

    expect(result).toEqual({
      ok: false,
      fieldErrors: {},
      formMessage: SIGN_IN_MESSAGES.couldNotSignIn,
    });
  });
});
