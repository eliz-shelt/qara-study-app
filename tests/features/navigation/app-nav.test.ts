import { activeAppNavId } from "../../../src/features/navigation/model/app-nav";

describe("activeAppNavId", () => {
  it.each([
    ["/studies", "studies"],
    ["/studies/", "studies"],
    ["/studies/abc", "studies"],
    ["/studies/abc/sessions/def", "studies"],
    ["/studies/abc/sessions/def/facilitate", "studies"],
    ["/practices", "practices"],
    ["/practices/", "practices"],
    ["/practices/prayer", "practices"],
    ["/practices/prayer/sift", "practices"],
    ["/activity", "activity"],
    ["/profile", "profile"],
  ] as const)("selects %s as %s", (pathname, id) => {
    expect(activeAppNavId(pathname)).toBe(id);
  });

  it.each(["/", "/sign-in", "/sign-up", "/join/ABC23XYZ", "/reset-password"])(
    "selects nothing on %s",
    (pathname) => {
      expect(activeAppNavId(pathname)).toBeNull();
    },
  );
});
