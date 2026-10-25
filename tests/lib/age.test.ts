import { isAdult, isOldEnoughToJoin, isTeen } from "../../src/lib/age";
import ageCases from "../fixtures/age-cases.json";

describe("age rules", () => {
  it.each(ageCases)(
    "born $birthdate, on $today",
    ({ birthdate, today, isTeen: teen, isAdult: adult, canJoin }) => {
      const todayUtc = new Date(`${today}T00:00:00Z`);

      expect(isTeen(birthdate, todayUtc)).toBe(teen);
      expect(isAdult(birthdate, todayUtc)).toBe(adult);
      expect(isOldEnoughToJoin(birthdate, todayUtc)).toBe(canJoin);
    },
  );

  describe("default today", () => {
    afterEach(() => {
      jest.useRealTimers();
    });

    it("uses the UTC calendar date, not the device's", () => {
      // 10:30 pm on Oct 22 in New York is already Oct 23 in UTC.
      jest.useFakeTimers().setSystemTime(new Date("2026-10-22T22:30:00-04:00"));

      expect(isOldEnoughToJoin("2013-10-23")).toBe(true);
    });
  });
});
