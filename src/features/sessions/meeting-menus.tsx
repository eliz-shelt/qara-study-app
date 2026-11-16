import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";

import {
  adjacentMonth,
  calendarMonth,
  canShowMonth,
  formatMeetingDate,
  meetingChoiceLabel,
  meetingTimeChoices,
  type CalendarDay,
  type CalendarMonth,
  type MeetingChoice,
} from "./model/meeting-choices";

const WEEKDAY_LABELS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;

/**
 * Props for the meeting date and time menus.
 */
export type MeetingMenusProps = {
  /** Current date, `YYYY-MM-DD`, or blank. */
  readonly date: string;
  /** Current time, `HH:MM`, or blank. */
  readonly time: string;
  /** Shown under the date menu when the date is rejected. */
  readonly dateError?: string | undefined;
  /** Shown under the time menu when the time is rejected. */
  readonly timeError?: string | undefined;
  /** Called with the next date value. */
  readonly onChangeDate: (value: string) => void;
  /** Called with the next time value. */
  readonly onChangeTime: (value: string) => void;
};

/**
 * Meeting date and time as two menus. A session can have no meeting.
 */
export function MeetingMenus({
  date,
  time,
  dateError,
  timeError,
  onChangeDate,
  onChangeTime,
}: MeetingMenusProps) {
  const times = meetingTimeChoices();

  return (
    <View className="gap-lg">
      <MeetingDateField
        error={dateError}
        onChange={onChangeDate}
        value={date}
      />
      <OptionMenu
        emptyLabel="No time"
        error={timeError}
        label="Meeting time"
        onChange={onChangeTime}
        options={times}
        value={time}
      />
      <Text className="text-caption text-muted">
        Choose No date and No time when this session has no meeting. Use local
        time.
      </Text>
    </View>
  );
}

/**
 * Props for the meeting date calendar.
 */
type MeetingDateFieldProps = {
  /** Current date, `YYYY-MM-DD`, or blank. */
  readonly value: string;
  /** Shown under the field when the date is rejected. */
  readonly error?: string | undefined;
  /** Called with the next date value. Blank clears the meeting date. */
  readonly onChange: (value: string) => void;
};

/**
 * A button that opens a month calendar. Choosing a day closes it.
 *
 * @param props - The current date and how to change it.
 */
function MeetingDateField({ value, error, onChange }: MeetingDateFieldProps) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState<CalendarMonth>(() => shownMonth(value));
  const today = new Date();
  const month = calendarMonth(shown.year, shown.month, today);
  const previous = adjacentMonth(shown.year, shown.month, -1);
  const next = adjacentMonth(shown.year, shown.month, 1);

  /** Opens the calendar on the selected month, or this month. */
  function openCalendar(): void {
    setShown(shownMonth(value));
    setOpen(true);
  }

  /** Saves a day and closes the calendar. */
  function choose(date: string): void {
    onChange(date);
    setOpen(false);
  }

  return (
    <View className="gap-xs">
      <Text className="text-body text-foreground">Meeting date</Text>
      <Pressable
        accessibilityLabel="Meeting date"
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        className="flex-row items-center justify-between rounded-md border border-line px-md py-sm"
        onPress={openCalendar}
      >
        <Text
          className={
            value.length > 0
              ? "text-body text-foreground"
              : "text-body text-muted"
          }
          numberOfLines={1}
        >
          {formatMeetingDate(value)}
        </Text>
        <Text className="text-body text-muted">▾</Text>
      </Pressable>
      {error ? (
        <Text
          accessibilityLiveRegion="polite"
          className="text-body text-foreground"
        >
          {error}
        </Text>
      ) : null}
      <Modal
        animationType="none"
        onRequestClose={() => setOpen(false)}
        transparent
        visible={open}
      >
        <View className="flex-1 justify-center px-lg">
          <Pressable
            accessibilityLabel="Close Meeting date"
            className="absolute bottom-0 left-0 right-0 top-0 bg-overlay"
            onPress={() => setOpen(false)}
          />
          <View className="relative z-10 gap-sm rounded-md bg-background p-md">
            <View className="flex-row items-center justify-between">
              <MonthStep
                enabled={canShowMonth(previous.year, previous.month, today)}
                label="Previous"
                onPress={() => setShown(previous)}
              />
              <Text className="text-body text-foreground">{month.label}</Text>
              <MonthStep
                enabled={canShowMonth(next.year, next.month, today)}
                label="Next"
                onPress={() => setShown(next)}
              />
            </View>
            <View
              accessibilityElementsHidden
              className="flex-row"
              importantForAccessibility="no-hide-descendants"
            >
              {WEEKDAY_LABELS.map((label) => (
                <Text
                  className="flex-1 text-center text-caption text-muted"
                  key={label}
                >
                  {label}
                </Text>
              ))}
            </View>
            {month.weeks.map((week) => (
              <View className="flex-row" key={weekKey(week)}>
                {week.map((day, index) => (
                  <View className="flex-1" key={day?.date ?? `blank-${index}`}>
                    {day ? (
                      <DayCell
                        day={day}
                        onPress={() => choose(day.date)}
                        selected={day.date === value}
                      />
                    ) : null}
                  </View>
                ))}
              </View>
            ))}
            <Pressable
              accessibilityRole="button"
              className="self-start py-md"
              onPress={() => choose("")}
            >
              <Text className="text-body text-accent">No date</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

/**
 * Props for a month-step control.
 */
type MonthStepProps = {
  /** Visible name. */
  readonly label: string;
  /** False at the first or last month the calendar offers. */
  readonly enabled: boolean;
  /** Shows the neighboring month. */
  readonly onPress: () => void;
};

/**
 * Previous or Next. A step past the offered year does not respond.
 *
 * @param props - The label, whether it can move, and the press handler.
 */
function MonthStep({ label, enabled, onPress }: MonthStepProps) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled: !enabled }}
      className="py-md"
      disabled={!enabled}
      onPress={onPress}
    >
      <Text
        className={enabled ? "text-body text-accent" : "text-body text-muted"}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Props for one day.
 */
type DayCellProps = {
  /** The day to show. */
  readonly day: CalendarDay;
  /** True when this day is the saved meeting date. */
  readonly selected: boolean;
  /** Saves this day. */
  readonly onPress: () => void;
};

/**
 * One selectable day. A day outside the next year is shown and cannot be chosen.
 *
 * @param props - The day, whether it is selected, and the press handler.
 */
function DayCell({ day, selected, onPress }: DayCellProps) {
  const label = formatMeetingDate(day.date);
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled: !day.selectable, selected }}
      className={`items-center justify-center rounded-md py-sm ${dayClass(day, selected)}`}
      disabled={!day.selectable}
      onPress={onPress}
    >
      <Text
        className={`text-body ${selected ? "text-accent-foreground" : day.selectable ? "text-foreground" : "text-muted"}`}
      >
        {day.day}
      </Text>
    </Pressable>
  );
}

/**
 * The surface for a day: selected, today, or plain.
 *
 * @param day - The cell being drawn.
 * @param selected - True when this day is the saved meeting date.
 * @returns Token classes for the cell.
 */
function dayClass(day: CalendarDay, selected: boolean): string {
  if (selected) {
    return "bg-accent";
  }
  if (day.isToday) {
    return "border border-accent";
  }
  return "";
}

/**
 * The month to open. A saved date opens its month. A blank date opens this month.
 *
 * @param value - `YYYY-MM-DD`, or blank.
 * @returns The year and month.
 */
function shownMonth(value: string): CalendarMonth {
  const match = /^(\d{4})-(\d{2})-\d{2}$/.exec(value);
  if (!match) {
    const today = new Date();
    return { year: today.getFullYear(), month: today.getMonth() + 1 };
  }
  return { year: Number(match[1]), month: Number(match[2]) };
}

/**
 * A stable key for a week. Uses the first real day in that week.
 *
 * @param week - Seven cells, some of them blank.
 * @returns A key that stays put while the month is open.
 */
function weekKey(week: readonly (CalendarDay | null)[]): string {
  const day = week.find((cell) => cell !== null);
  return day ? day.date : "blank-week";
}

/**
 * Props for one meeting menu.
 */
type OptionMenuProps = {
  /** Name of the menu. */
  readonly label: string;
  /** Label used when the value is blank. */
  readonly emptyLabel: string;
  /** Current value. */
  readonly value: string;
  /** Choices in menu order. */
  readonly options: readonly MeetingChoice[];
  /** Shown under the menu when present. */
  readonly error?: string | undefined;
  /** Called with the chosen value. */
  readonly onChange: (value: string) => void;
};

/**
 * A button that opens a scrollable list of choices.
 *
 * @param props - The menu label, choices, and current value.
 */
function OptionMenu({
  label,
  emptyLabel,
  value,
  options,
  error,
  onChange,
}: OptionMenuProps) {
  const [open, setOpen] = useState(false);
  const selectedLabel = meetingChoiceLabel(options, value, emptyLabel);

  return (
    <View className="gap-xs">
      <Text className="text-body text-foreground">{label}</Text>
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        className="flex-row items-center justify-between rounded-md border border-line px-md py-sm"
        onPress={() => setOpen(true)}
      >
        <Text
          className={
            value.length > 0
              ? "text-body text-foreground"
              : "text-body text-muted"
          }
          numberOfLines={1}
        >
          {selectedLabel}
        </Text>
        <Text className="text-body text-muted">▾</Text>
      </Pressable>
      {error ? (
        <Text
          accessibilityLiveRegion="polite"
          className="text-body text-foreground"
        >
          {error}
        </Text>
      ) : null}
      <Modal
        animationType="none"
        onRequestClose={() => setOpen(false)}
        transparent
        visible={open}
      >
        <View className="flex-1 justify-center px-lg">
          <Pressable
            accessibilityLabel={`Close ${label}`}
            className="absolute bottom-0 left-0 right-0 top-0 bg-overlay"
            onPress={() => setOpen(false)}
          />
          <View className="relative z-10 max-h-64 overflow-hidden rounded-md bg-background">
            <ScrollView>
              {options.map((option) => {
                const selected = option.value === value;
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    className={
                      selected ? "bg-accent px-md py-md" : "px-md py-md"
                    }
                    key={option.label}
                    onPress={() => {
                      onChange(option.value);
                      setOpen(false);
                    }}
                  >
                    <Text
                      className={
                        selected
                          ? "text-body text-accent-foreground"
                          : "text-body text-foreground"
                      }
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}
