import {
  birthDays,
  birthYears,
  clampBirthDay,
  formatBirthdate,
} from "../../../src/features/auth/model/birthdate";

const TODAY = new Date("2026-10-28T00:00:00Z");

describe("birthYears", () => {
  it("starts at the UTC year and goes back 120 years", () => {
    const years = birthYears(TODAY);

    expect(years[0]).toBe(2026);
    expect(years[years.length - 1]).toBe(1906);
    expect(years).toHaveLength(121);
  });
});

describe("birthDays", () => {
  it("uses 29 days for February in a leap year", () => {
    expect(birthDays(2024, 2)).toHaveLength(29);
  });

  it("uses 28 days for February in a common year", () => {
    expect(birthDays(2023, 2)).toHaveLength(28);
  });

  it("includes February 29 before a year is chosen", () => {
    expect(birthDays(null, 2)).toHaveLength(29);
  });

  it("uses 31 days before a month is chosen", () => {
    expect(birthDays(2026, null)).toHaveLength(31);
  });
});

describe("clampBirthDay", () => {
  it("clears February 29 in a common year", () => {
    expect(clampBirthDay(2023, 2, 29)).toBeNull();
  });

  it("keeps February 29 in a leap year", () => {
    expect(clampBirthDay(2024, 2, 29)).toBe(29);
  });
});

describe("formatBirthdate", () => {
  it("builds a YYYY-MM-DD date", () => {
    expect(formatBirthdate({ year: 2000, month: 1, day: 15 })).toBe(
      "2000-01-15",
    );
  });

  it("stays empty until every part is chosen", () => {
    expect(formatBirthdate({ year: 2000, month: 1, day: null })).toBe("");
  });
});
