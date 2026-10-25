const TEEN_MIN_AGE = 13;
const ADULT_MIN_AGE = 18;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Client age rules. These only drive UI hints. The database functions
 * `is_adult` and `is_teen` are the authority (decision 004). Every calendar
 * date here is read in UTC so the client and Postgres agree near a birthday.
 */

/**
 * Parses a calendar birthdate. Accepts `YYYY-MM-DD` or a Date.
 * Returns midnight UTC of that calendar day.
 * Throws when the value is missing, malformed, or in the future.
 */
export function parseBirthdate(
  birthdate: string | Date,
  today: Date = new Date(),
): Date {
  if (Number.isNaN(today.getTime())) {
    throw new Error("Invalid comparison date.");
  }

  const date =
    birthdate instanceof Date
      ? startOfUtcDay(birthdate)
      : parseIsoDate(birthdate);

  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid birthdate.");
  }

  if (date.getTime() > startOfUtcDay(today).getTime()) {
    throw new Error("Birthdate cannot be in the future.");
  }

  return date;
}

/**
 * Whole years completed between the birthdate and today, by UTC calendar date.
 * A Feb 29 birthday is reached on Mar 1 in a non-leap year.
 */
export function ageInYears(
  birthdate: string | Date,
  today: Date = new Date(),
): number {
  const birth = parseBirthdate(birthdate, today);

  let years = today.getUTCFullYear() - birth.getUTCFullYear();
  const hadBirthday =
    today.getUTCMonth() > birth.getUTCMonth() ||
    (today.getUTCMonth() === birth.getUTCMonth() &&
      today.getUTCDate() >= birth.getUTCDate());

  if (!hadBirthday) {
    years -= 1;
  }

  return years;
}

/**
 * True when the person is 13–17 today.
 */
export function isTeen(birthdate: string | Date, today?: Date): boolean {
  const age = ageInYears(birthdate, today);
  return age >= TEEN_MIN_AGE && age < ADULT_MIN_AGE;
}

/**
 * True when the person is 18 or older today.
 */
export function isAdult(birthdate: string | Date, today?: Date): boolean {
  return ageInYears(birthdate, today) >= ADULT_MIN_AGE;
}

/**
 * True when the person is old enough to join (13+).
 */
export function isOldEnoughToJoin(
  birthdate: string | Date,
  today?: Date,
): boolean {
  return ageInYears(birthdate, today) >= TEEN_MIN_AGE;
}

/**
 * Parses a strict ISO calendar date string into midnight UTC.
 */
function parseIsoDate(value: string): Date {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error("Birthdate is required.");
  }

  const match = ISO_DATE.exec(value.trim());
  if (!match) {
    throw new Error("Birthdate must be a YYYY-MM-DD date.");
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error("Invalid birthdate.");
  }

  return date;
}

/**
 * Strips the time portion, keeping the calendar day in UTC.
 */
function startOfUtcDay(value: Date): Date {
  return new Date(
    Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()),
  );
}
