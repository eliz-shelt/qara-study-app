import {
  isSafeReturnPath,
  joinReturnPath,
  resolveGateDestination,
} from "../../../src/features/auth/model/session-gate";

describe("isSafeReturnPath", () => {
  it.each([
    "/studies",
    "/studies/abc",
    "/studies/abc/sessions/def",
    "/studies/abc/sessions/def/facilitate",
    "/practices",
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

describe("resolveGateDestination", () => {
  it.each(["/", "/sign-up", "/join/ABC23XYZ", "/studies"])(
    "never redirects a signed-out user on %s",
    (pathname) => {
      expect(
        resolveGateDestination({ pathname, hasSession: false }),
      ).toBeNull();
    },
  );

  it("sends a signed-in user from an entry path to /studies by default", () => {
    expect(resolveGateDestination({ pathname: "/", hasSession: true })).toBe(
      "/studies",
    );
    expect(
      resolveGateDestination({ pathname: "/sign-up/", hasSession: true }),
    ).toBe("/studies");
  });

  it("honors a safe returnTo after sign-in", () => {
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
        resolveGateDestination({ pathname: "/", hasSession: true, returnTo }),
      ).toBe("/studies");
    },
  );

  it("keeps a signed-in user on app routes and the join route", () => {
    for (const pathname of ["/studies", "/practices", "/join/ABC23XYZ"]) {
      expect(resolveGateDestination({ pathname, hasSession: true })).toBeNull();
    }
  });
});
