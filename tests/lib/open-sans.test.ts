import { OPEN_SANS_FACES, OPEN_SANS_FAMILY } from "../../src/lib/open-sans";

describe("Open Sans", () => {
  it("uses one family, Regular at 400 and SemiBold at 600", () => {
    expect(OPEN_SANS_FAMILY).toBe("Open Sans");
    expect(OPEN_SANS_FACES).toEqual([
      { file: "OpenSans-Regular.ttf", weight: 400 },
      { file: "OpenSans-SemiBold.ttf", weight: 600 },
    ]);
  });
});
