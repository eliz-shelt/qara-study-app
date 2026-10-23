const TEEN_MIN_AGE = 13;
const ADULT_MIN_AGE = 18;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Parses a calendar birthdate. Accepts `YYYY-MM-DD` or a Date.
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
    birthdate instanceof Date ? copyDate(birthdate) : parseIsoDate(birthdate);

  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid birthdate.");
  }

  if (startOfDay(date).getTime() > startOfDay(today).getTime()) {
    throw new Error("Birthdate cannot be in the future.");
  }

  return date;
}

/**
 * Whole years completed between the birthdate and today.
 */
export function ageInYears(
  birthdate: string | Date,
  today: Date = new Date(),
): number {
  const birth = parseBirthdate(birthdate, today);
  const now = startOfDay(today);

  let years = now.getFullYear() - birth.getFullYear();
  const hadBirthday =
    now.getMonth() > birth.getMonth() ||
    (now.getMonth() === birth.getMonth() && now.getDate() >= birth.getDate());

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
 * Parses a strict ISO calendar date string into a local Date.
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
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    throw new Error("Invalid birthdate.");
  }

  return date;
}

/**
 * Returns a new Date with the same instant as the input.
 */
function copyDate(value: Date): Date {
  return new Date(value.getTime());
}

/**
 * Strips the time portion, keeping the calendar day in local time.
 */
function startOfDay(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}
