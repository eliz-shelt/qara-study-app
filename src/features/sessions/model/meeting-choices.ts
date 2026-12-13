/**
 * One row in a meeting date or time menu.
 */
export type MeetingChoice = {
  /** Value saved on the draft. Blank means no meeting. */
  readonly value: string;
  /** Words shown in the menu. */
  readonly label: string;
};

/**
 * How many days past today the calendar still offers.
 */
const MEETING_DATE_HORIZON_DAYS = 365;

/**
 * Minutes between time choices.
 */
const MEETING_MINUTE_STEP = 30;

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/**
 * One day cell in the meeting calendar.
 */
export type CalendarDay = {
  /** Local `YYYY-MM-DD` value saved on the draft. */
  readonly date: string;
  /** Day of the month, 1–31. */
  readonly day: number;
  /** True when this day is today or within the next year. */
  readonly selectable: boolean;
  /** True when this day is `today`. */
  readonly isToday: boolean;
};

/**
 * A year and month the calendar can show. `month` is 1–12.
 */
export type CalendarMonth = {
  /** Calendar year. */
  readonly year: number;
  /** Calendar month from 1 to 12. */
  readonly month: number;
};

/**
 * One month laid out as weeks. A week starts on Sunday. Empty cells are null.
 */
export type CalendarMonthView = CalendarMonth & {
  /** Title, such as "November 2026". */
  readonly label: string;
  /** Weeks of seven cells, including leading and trailing blanks. */
  readonly weeks: readonly (readonly (CalendarDay | null)[])[];
};

/**
 * Splits a stored meeting instant into the date and time the draft form edits.
 * Blank fields mean the session has no meeting.
 *
 * @param iso - Meeting time as an ISO timestamp, or null.
 * @returns Local `YYYY-MM-DD` and `HH:MM`, or blank strings.
 */
export function meetingFormValue(iso: string | null): {
  readonly date: string;
  readonly time: string;
} {
  if (iso === null) {
    return { date: "", time: "" };
  }
  const instant = new Date(iso);
  if (Number.isNaN(instant.getTime())) {
    return { date: "", time: "" };
  }
  return {
    date: formatIsoDate(instant),
    time: `${pad(instant.getHours())}:${pad(instant.getMinutes())}`,
  };
}

/**
 * The closed-field label for a meeting date.
 *
 * @param value - `YYYY-MM-DD`, or blank.
 * @returns A readable date, "No date" when blank, or the raw value when it is not a date.
 */
export function formatMeetingDate(value: string): string {
  if (value.length === 0) {
    return "No date";
  }
  const date = parseIsoDate(value);
  return date ? formatDateLabel(date) : value;
}

/**
 * Builds one month. Days before today, and days more than a year ahead, stay visible but cannot be chosen.
 *
 * @param year - Calendar year.
 * @param month - Calendar month from 1 to 12.
 * @param today - The local day the range is measured from.
 * @returns The month title and its weeks.
 */
export function calendarMonth(
  year: number,
  month: number,
  today: Date,
): CalendarMonthView {
  const first = new Date(year, month - 1, 1);
  const dayCount = new Date(year, month, 0).getDate();
  const todayIso = formatIsoDate(startOfDay(today));
  const cells: (CalendarDay | null)[] = [
    ...Array.from({ length: first.getDay() }, () => null),
    ...Array.from({ length: dayCount }, (_, index) => {
      const day = index + 1;
      const date = new Date(year, month - 1, day);
      const iso = formatIsoDate(date);
      return {
        date: iso,
        day,
        selectable: isSelectableMeetingDate(date, today),
        isToday: iso === todayIso,
      };
    }),
  ];
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  const weeks: (CalendarDay | null)[][] = [];
  for (let index = 0; index < cells.length; index += 7) {
    weeks.push(cells.slice(index, index + 7));
  }
  return {
    year,
    month,
    label: `${MONTHS[month - 1]} ${year}`,
    weeks,
  };
}

/**
 * The month before or after `month`.
 *
 * @param year - Calendar year.
 * @param month - Calendar month from 1 to 12.
 * @param delta - `-1` for the previous month, `1` for the next.
 * @returns The neighboring month.
 */
export function adjacentMonth(
  year: number,
  month: number,
  delta: -1 | 1,
): CalendarMonth {
  const date = new Date(year, month - 1 + delta, 1);
  return { year: date.getFullYear(), month: date.getMonth() + 1 };
}

/**
 * True when the calendar may show this month. The window is the current month through one year ahead.
 *
 * @param year - Calendar year.
 * @param month - Calendar month from 1 to 12.
 * @param today - The local day the window is measured from.
 * @returns Whether Previous or Next may land on this month.
 */
export function canShowMonth(
  year: number,
  month: number,
  today: Date,
): boolean {
  const start = startOfDay(today);
  const end = addDays(start, MEETING_DATE_HORIZON_DAYS);
  const index = year * 12 + month;
  const earliest = start.getFullYear() * 12 + (start.getMonth() + 1);
  const latest = end.getFullYear() * 12 + (end.getMonth() + 1);
  return index >= earliest && index <= latest;
}

/**
 * Local times a leader can choose, every 30 minutes, starting with no time.
 * Values are `HH:MM` on a 24-hour clock.
 *
 * @returns Menu rows in order.
 */
export function meetingTimeChoices(): readonly MeetingChoice[] {
  const times = Array.from(
    { length: (24 * 60) / MEETING_MINUTE_STEP },
    (_, index) => {
      const minutes = index * MEETING_MINUTE_STEP;
      const hour = Math.floor(minutes / 60);
      const minute = minutes % 60;
      return {
        value: `${pad(hour)}:${pad(minute)}`,
        label: formatTimeLabel(hour, minute),
      };
    },
  );
  return [{ value: "", label: "No time" }, ...times];
}

/**
 * The label for a saved value, or the value itself when it is not in the menu.
 *
 * @param choices - Rows from a meeting menu.
 * @param value - The current field value.
 * @param emptyLabel - Label used when the value is blank and missing from the menu.
 * @returns The words to show on the closed menu.
 */
export function meetingChoiceLabel(
  choices: readonly MeetingChoice[],
  value: string,
  emptyLabel: string,
): string {
  const match = choices.find((choice) => choice.value === value);
  if (match) {
    return match.label;
  }
  return value.length === 0 ? emptyLabel : value;
}

/**
 * True from the start of today through one year ahead.
 *
 * @param date - A local calendar day.
 * @param today - The local day the range is measured from.
 * @returns Whether the calendar may save this day.
 */
function isSelectableMeetingDate(date: Date, today: Date): boolean {
  const day = startOfDay(date).getTime();
  const start = startOfDay(today).getTime();
  const end = addDays(startOfDay(today), MEETING_DATE_HORIZON_DAYS).getTime();
  return day >= start && day <= end;
}

/**
 * Midnight on the local calendar day of `date`.
 *
 * @param date - Any instant on that day.
 * @returns The local midnight.
 */
function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * A local date shifted by `days`.
 *
 * @param date - The starting local midnight.
 * @param days - How many days to add.
 * @returns The later local midnight.
 */
function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(date.getDate() + days);
  return next;
}

/**
 * Parses a local `YYYY-MM-DD` date. Rejects a day the month does not contain.
 *
 * @param value - The stored date.
 * @returns The local midnight, or null when the text is not a real date.
 */
function parseIsoDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return null;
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
    return null;
  }
  return date;
}

/**
 * Local calendar date as `YYYY-MM-DD`.
 *
 * @param date - A local date.
 * @returns The date the draft parser accepts.
 */
function formatIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * A date a person can read, such as "Monday, November 16, 2026".
 *
 * @param date - A local date.
 * @returns The menu label.
 */
function formatDateLabel(date: Date): string {
  const weekday = WEEKDAYS[date.getDay()];
  const month = MONTHS[date.getMonth()];
  return `${weekday}, ${month} ${date.getDate()}, ${date.getFullYear()}`;
}

/**
 * A 12-hour clock label, such as "7:30 PM".
 *
 * @param hour - Hour from 0 to 23.
 * @param minute - Minute from 0 to 59.
 * @returns The menu label.
 */
function formatTimeLabel(hour: number, minute: number): string {
  const period = hour < 12 ? "AM" : "PM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${pad(minute)} ${period}`;
}

/**
 * Pads a number to two digits.
 *
 * @param value - A month, day, hour, or minute.
 * @returns The two-digit text.
 */
function pad(value: number): string {
  return String(value).padStart(2, "0");
}
