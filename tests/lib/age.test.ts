import { isAdult, isOldEnoughToJoin, isTeen } from "../../src/lib/age";

const TODAY = new Date(2026, 9, 22);

describe("age rules", () => {
  const cases = [
    {
      age: 12,
      birthdate: "2014-10-22",
      teen: false,
      adult: false,
      canJoin: false,
    },
    {
      age: 13,
      birthdate: "2013-10-22",
      teen: true,
      adult: false,
      canJoin: true,
    },
    {
      age: 17,
      birthdate: "2009-10-22",
      teen: true,
      adult: false,
      canJoin: true,
    },
    {
      age: 18,
      birthdate: "2008-10-22",
      teen: false,
      adult: true,
      canJoin: true,
    },
  ] as const;

  it.each(cases)(
    "classifies a $age-year-old",
    ({ birthdate, teen, adult, canJoin }) => {
      expect(isTeen(birthdate, TODAY)).toBe(teen);
      expect(isAdult(birthdate, TODAY)).toBe(adult);
      expect(isOldEnoughToJoin(birthdate, TODAY)).toBe(canJoin);
    },
  );
});
