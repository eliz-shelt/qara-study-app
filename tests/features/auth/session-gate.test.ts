import {
  isPublicPath,
  sessionGateRedirect,
} from "../../../src/features/auth/model/session-gate";

describe("isPublicPath", () => {
  it.each(["/", "/sign-up", "/join", "/join/ABC23XYZ"])(
    "allows signed-out access to %s",
    (pathname) => {
      expect(isPublicPath(pathname)).toBe(true);
    },
  );

  it.each([
    "/studies",
    "/studies/test-study",
    "/studies/test-study/sessions/test-session",
    "/studies/test-study/sessions/test-session/facilitate",
    "/practices",
  ])("rejects signed-out access to %s", (pathname) => {
    expect(isPublicPath(pathname)).toBe(false);
  });
});

describe("sessionGateRedirect", () => {
  it("waits when the path is not ready", () => {
    expect(sessionGateRedirect("", false)).toBeNull();
    expect(sessionGateRedirect("", true)).toBeNull();
  });

  it.each(["/", "/sign-up", "/join/ABC23XYZ"])(
    "keeps a signed-out user on %s",
    (pathname) => {
      expect(sessionGateRedirect(pathname, false)).toBeNull();
    },
  );

  it("sends a signed-out user from a protected path to /", () => {
    expect(sessionGateRedirect("/studies", false)).toBe("/");
    expect(sessionGateRedirect("/practices", false)).toBe("/");
  });

  it("sends a signed-in user from / or /sign-up to /studies", () => {
    expect(sessionGateRedirect("/", true)).toBe("/studies");
    expect(sessionGateRedirect("/sign-up", true)).toBe("/studies");
  });

  it("keeps a signed-in user on app routes", () => {
    expect(sessionGateRedirect("/studies", true)).toBeNull();
    expect(sessionGateRedirect("/studies/test-study", true)).toBeNull();
    expect(sessionGateRedirect("/practices", true)).toBeNull();
    expect(sessionGateRedirect("/join/ABC23XYZ", true)).toBeNull();
  });
});
