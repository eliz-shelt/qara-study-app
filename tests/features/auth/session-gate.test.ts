import {
  isSafeReturnPath,
  joinReturnPath,
  joinScreenActions,
  resolveGateDestination,
  signInHref,
  signUpHref,
} from "../../../src/features/auth/model/session-gate";

describe("isSafeReturnPath", () => {
  it.each([
    "/studies",
    "/studies/abc",
    "/studies/abc/sessions/def",
    "/studies/abc/sessions/def/facilitate",
    "/activity",
    "/practices",
    "/practices/prayer",
    "/practices/prayer/sift",
    "/profile",
    "/join/ABC23XYZ",
  ])("accepts %s", (returnTo) => {
    expect(isSafeReturnPath(returnTo)).toBe(true);
  });

  it.each([
    undefined,
    "",
    "//evil.com",
    "https://evil.com",
    "javascript:alert(1)",
    "/\\evil",
    "/unknown",
    "/studies/abc/extra/segments",
    "studies",
    "/join/ABC23XYZ?x=1",
  ])("rejects %s", (returnTo) => {
    expect(isSafeReturnPath(returnTo)).toBe(false);
  });
});

describe("joinReturnPath", () => {
  it("builds the invite path", () => {
    expect(joinReturnPath("ABC23XYZ")).toBe("/join/ABC23XYZ");
  });
});

describe("joinScreenActions", () => {
  it("offers sign-in and sign-up when signed out", () => {
    expect(joinScreenActions(false)).toEqual(["sign-in", "sign-up"]);
  });

  it("offers studies when signed in", () => {
    expect(joinScreenActions(true)).toEqual(["studies"]);
  });
});

describe("signInHref", () => {
  it("keeps a safe invite return path", () => {
    expect(signInHref("/join/ABC23XYZ")).toEqual({
      pathname: "/sign-in",
      params: { returnTo: "/join/ABC23XYZ" },
    });
  });

  it.each([undefined, "//evil.com", "https://evil.com", "/\\evil"])(
    "drops unsafe returnTo %s",
    (returnTo) => {
      expect(signInHref(returnTo)).toBe("/sign-in");
    },
  );
});

describe("signUpHref", () => {
  it("keeps a safe invite return path", () => {
    expect(signUpHref("/join/ABC23XYZ")).toEqual({
      pathname: "/sign-up",
      params: { returnTo: "/join/ABC23XYZ" },
    });
  });

  it.each([undefined, "//evil.com", "https://evil.com", "/\\evil"])(
    "drops unsafe returnTo %s",
    (returnTo) => {
      expect(signUpHref(returnTo)).toBe("/sign-up");
    },
  );
});

describe("resolveGateDestination", () => {
  it.each([
    "/",
    "/sign-in",
    "/sign-up",
    "/forgot-password",
    "/reset-password",
    "/join/ABC23XYZ",
    "/studies",
  ])("never redirects a signed-out user on %s", (pathname) => {
    expect(resolveGateDestination({ pathname, hasSession: false })).toBeNull();
  });

  it("sends a signed-in user from an entry path to /studies by default", () => {
    expect(
      resolveGateDestination({ pathname: "/sign-in", hasSession: true }),
    ).toBe("/studies");
    expect(
      resolveGateDestination({ pathname: "/sign-up/", hasSession: true }),
    ).toBe("/studies");
    expect(
      resolveGateDestination({
        pathname: "/forgot-password",
        hasSession: true,
      }),
    ).toBe("/studies");
  });

  it("keeps a recovery session on /reset-password", () => {
    expect(
      resolveGateDestination({
        pathname: "/reset-password",
        hasSession: true,
      }),
    ).toBeNull();
    expect(
      resolveGateDestination({
        pathname: "/reset-password/",
        hasSession: true,
      }),
    ).toBeNull();
  });

  it("honors a safe returnTo after sign-in", () => {
    expect(
      resolveGateDestination({
        pathname: "/sign-in",
        hasSession: true,
        returnTo: "/join/ABC23XYZ",
      }),
    ).toBe("/join/ABC23XYZ");
    expect(
      resolveGateDestination({
        pathname: "/sign-up",
        hasSession: true,
        returnTo: "/join/ABC23XYZ",
      }),
    ).toBe("/join/ABC23XYZ");
  });

  it.each(["//evil.com", "https://evil.com", "/\\evil"])(
    "ignores unsafe returnTo %s",
    (returnTo) => {
      expect(
        resolveGateDestination({
          pathname: "/sign-in",
          hasSession: true,
          returnTo,
        }),
      ).toBe("/studies");
    },
  );

  it("keeps a signed-in user on app routes and the join route", () => {
    for (const pathname of [
      "/",
      "/studies",
      "/practices",
      "/activity",
      "/profile",
      "/join/ABC23XYZ",
    ]) {
      expect(resolveGateDestination({ pathname, hasSession: true })).toBeNull();
    }
  });
});
