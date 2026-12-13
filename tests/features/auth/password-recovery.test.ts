import {
  clearPasswordRecovery,
  FORGOT_PASSWORD_MESSAGES,
  hasPasswordRecovery,
  isHiddenRecoveryError,
  isRecoveryCallback,
  markPasswordRecovery,
  parseForgotPassword,
  parseNewPassword,
  recoveryCode,
  RESET_PASSWORD_MESSAGES,
  resetPasswordRedirectUrl,
  submitForgotPassword,
  submitNewPassword,
} from "../../../src/features/auth/model/password-recovery";
import { PASSWORD_RULE_MESSAGE } from "../../../src/features/auth/model/password";

describe("FORGOT_PASSWORD_MESSAGES", () => {
  it("tells a reader that reset is for developers", () => {
    expect(FORGOT_PASSWORD_MESSAGES.adminsOnly).toBe(
      "This page is for website admins only. You will not be able to reset your password if you're not a developer. Sorry!",
    );
  });
});

describe("parseForgotPassword", () => {
  it("normalizes a valid email", () => {
    expect(parseForgotPassword({ email: " Ada@Example.com " })).toEqual({
      ok: true,
      value: { email: "ada@example.com" },
    });
  });

  it("rejects an invalid email", () => {
    expect(parseForgotPassword({ email: "not-an-email" })).toEqual({
      ok: false,
      fieldErrors: { email: FORGOT_PASSWORD_MESSAGES.email },
    });
  });
});

describe("submitForgotPassword", () => {
  it("sends the normalized email and uses one success sentence", async () => {
    const sent: string[] = [];

    await expect(
      submitForgotPassword(
        { email: "Ada@Example.com" },
        {
          sendResetEmail: (email) => {
            sent.push(email);
            return Promise.resolve();
          },
        },
      ),
    ).resolves.toEqual({
      ok: true,
      formMessage: FORGOT_PASSWORD_MESSAGES.sent,
    });
    expect(FORGOT_PASSWORD_MESSAGES.sent).toBe(
      "If an account uses that email, we sent a link to choose a new password.",
    );
    expect(sent).toEqual(["ada@example.com"]);
  });

  it("does not send when the email is invalid", async () => {
    let sent = false;

    await expect(
      submitForgotPassword(
        { email: "not-an-email" },
        {
          sendResetEmail: () => {
            sent = true;
            return Promise.resolve();
          },
        },
      ),
    ).resolves.toMatchObject({ ok: false });
    expect(sent).toBe(false);
  });

  it("returns the retry sentence when the send fails", async () => {
    await expect(
      submitForgotPassword(
        { email: "ada@example.com" },
        {
          sendResetEmail: () => Promise.reject(new Error("offline")),
        },
      ),
    ).resolves.toEqual({
      ok: false,
      fieldErrors: {},
      formMessage: FORGOT_PASSWORD_MESSAGES.couldNotSend,
    });
  });
});

describe("isHiddenRecoveryError", () => {
  it("hides an unknown account and keeps other failures", () => {
    expect(isHiddenRecoveryError("user_not_found")).toBe(true);
    expect(isHiddenRecoveryError("over_email_send_rate_limit")).toBe(false);
    expect(isHiddenRecoveryError(undefined)).toBe(false);
  });
});

describe("parseNewPassword", () => {
  it("rejects a short password", () => {
    expect(parseNewPassword("short")).toEqual({
      ok: false,
      fieldErrors: { password: PASSWORD_RULE_MESSAGE },
    });
  });

  it("rejects a password missing a required character", () => {
    expect(parseNewPassword("secret12")).toEqual({
      ok: false,
      fieldErrors: { password: RESET_PASSWORD_MESSAGES.password },
    });
  });

  it("accepts a password that meets every rule", () => {
    expect(parseNewPassword("Secret12")).toEqual({
      ok: true,
      value: "Secret12",
    });
  });
});

describe("submitNewPassword", () => {
  it("does not call Auth when the password breaks the rules", async () => {
    let updated = false;

    await expect(
      submitNewPassword("secret12", {
        updatePassword: () => {
          updated = true;
          return Promise.resolve();
        },
      }),
    ).resolves.toMatchObject({ ok: false });
    expect(updated).toBe(false);
  });

  it("returns the retry sentence when the save fails", async () => {
    await expect(
      submitNewPassword("Secret12", {
        updatePassword: () => Promise.reject(new Error("weak_password")),
      }),
    ).resolves.toEqual({
      ok: false,
      fieldErrors: {},
      formMessage: RESET_PASSWORD_MESSAGES.couldNotSave,
    });
  });
});

describe("resetPasswordRedirectUrl", () => {
  it("uses the web origin and the native link", () => {
    expect(
      resetPasswordRedirectUrl({
        platform: "web",
        webOrigin: "http://localhost:8081/",
        nativeUrl: "qara://reset-password",
      }),
    ).toBe("http://localhost:8081/reset-password");
    expect(
      resetPasswordRedirectUrl({
        platform: "native",
        webOrigin: "http://localhost:8081",
        nativeUrl: "qara://reset-password",
      }),
    ).toBe("qara://reset-password");
  });
});

describe("isRecoveryCallback", () => {
  it("accepts a recovery code or type on the reset screen", () => {
    expect(
      isRecoveryCallback("http://localhost:8081/reset-password?code=abc"),
    ).toBe(true);
    expect(recoveryCode("http://localhost:8081/reset-password?code=abc")).toBe(
      "abc",
    );
    expect(isRecoveryCallback("qara://reset-password?code=abc")).toBe(true);
    expect(
      isRecoveryCallback(
        "http://localhost:8081/reset-password#access_token=token&type=recovery",
      ),
    ).toBe(true);
  });

  it("rejects a visit that is not a recovery callback", () => {
    expect(isRecoveryCallback("http://localhost:8081/reset-password")).toBe(
      false,
    );
    expect(isRecoveryCallback("http://localhost:8081/?code=abc")).toBe(false);
    expect(
      isRecoveryCallback(
        "http://localhost:8081/reset-password?error=access_denied&error_code=otp_expired",
      ),
    ).toBe(false);
    expect(recoveryCode("http://localhost:8081/reset-password")).toBeNull();
  });
});

describe("password recovery marker", () => {
  beforeEach(() => {
    clearPasswordRecovery();
  });

  it("remembers a recovery visit until it is cleared", () => {
    expect(hasPasswordRecovery()).toBe(false);
    markPasswordRecovery();
    expect(hasPasswordRecovery()).toBe(true);
    clearPasswordRecovery();
    expect(hasPasswordRecovery()).toBe(false);
  });
});
