import { MONTSERRAT_FACES, MONTSERRAT_FAMILY } from "../../src/lib/montserrat";

describe("Montserrat", () => {
  it("uses one family, Regular at 400 and SemiBold at 600", () => {
    expect(MONTSERRAT_FAMILY).toBe("Montserrat");
    expect(MONTSERRAT_FACES).toEqual([
      { file: "Montserrat-Regular.ttf", weight: 400 },
      { file: "Montserrat-SemiBold.ttf", weight: 600 },
    ]);
  });
});
