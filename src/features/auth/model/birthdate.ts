/**
 * How many years back the birth year menu reaches.
 */
const EARLIEST_BIRTH_YEAR_OFFSET = 120;

/**
 * Month choices for the birthdate menus. `value` is the calendar month, 1–12.
 */
export const BIRTHDATE_MONTHS: readonly {
  readonly value: number;
  readonly label: string;
}[] = [
  { value: 1, label: "January" },
  { value: 2, label: "February" },
  { value: 3, label: "March" },
  { value: 4, label: "April" },
  { value: 5, label: "May" },
  { value: 6, label: "June" },
  { value: 7, label: "July" },
  { value: 8, label: "August" },
  { value: 9, label: "September" },
  { value: 10, label: "October" },
  { value: 11, label: "November" },
  { value: 12, label: "December" },
];

/**
 * The three menu values that become a `YYYY-MM-DD` birthdate.
 */
export type BirthdateParts = {
  /** Calendar year, or null when the year menu is untouched. */
  readonly year: number | null;
  /** Calendar month from 1 to 12, or null when untouched. */
  readonly month: number | null;
  /** Day of the month, or null when untouched or no longer valid. */
  readonly day: number | null;
};

/**
 * Years the menu offers, newest first, using the UTC year of `today`.
 */
export function birthYears(today: Date = new Date()): readonly number[] {
  const latest = today.getUTCFullYear();
  const earliest = latest - EARLIEST_BIRTH_YEAR_OFFSET;
  return Array.from(
    { length: latest - earliest + 1 },
    (_, index) => latest - index,
  );
}

/**
 * Days of `month` (1–12). February uses `year` so a leap day appears only in a leap year.
 * When the year is not chosen yet, February includes the 29th.
 */
export function birthDays(
  year: number | null,
  month: number | null,
): readonly number[] {
  const count = month === null ? 31 : daysInMonth(year ?? 2024, month);
  return Array.from({ length: count }, (_, index) => index + 1);
}

/**
 * Drops a day that the month does not contain, such as February 31.
 */
export function clampBirthDay(
  year: number | null,
  month: number | null,
  day: number | null,
): number | null {
  if (day === null || month === null) {
    return day;
  }
  return birthDays(year, month).includes(day) ? day : null;
}

/**
 * Builds the `YYYY-MM-DD` string the sign-up schema expects.
 * Returns an empty string until month, day, and year are all chosen.
 */
export function formatBirthdate(parts: BirthdateParts): string {
  const { year, month, day } = parts;
  if (year === null || month === null || day === null) {
    return "";
  }
  const monthText = String(month).padStart(2, "0");
  const dayText = String(day).padStart(2, "0");
  return `${year}-${monthText}-${dayText}`;
}

/**
 * Days in a calendar month. `month` is 1–12.
 */
function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}
