import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";

import {
  BIRTHDATE_MONTHS,
  birthDays,
  birthYears,
  clampBirthDay,
  type BirthdateParts,
} from "./model/birthdate";

/**
 * Props for the month, day, and year menus.
 */
export type BirthdateFieldProps = {
  /** Current menu values. */
  readonly value: BirthdateParts;
  /** Shown under the menus when the date is rejected. */
  readonly error?: string | undefined;
  /** Called with the next menu values. An impossible day is cleared. */
  readonly onChange: (value: BirthdateParts) => void;
};

/**
 * One choice in a birthdate menu.
 */
type MenuOption = {
  /** Value stored on the birthdate. */
  readonly value: number;
  /** Label shown in the menu. */
  readonly label: string;
};

/**
 * Birthdate as three menus. The screen turns the parts into `YYYY-MM-DD`.
 */
export function BirthdateField({
  value,
  error,
  onChange,
}: BirthdateFieldProps) {
  const monthLabel = BIRTHDATE_MONTHS.find(
    (month) => month.value === value.month,
  )?.label;

  return (
    <View className="gap-xs">
      <Text className="text-body text-foreground">Birthdate</Text>
      <View className="flex-col gap-sm sm:flex-row">
        <OptionMenu
          label="Month"
          onChange={(month) =>
            onChange({
              ...value,
              month,
              day: clampBirthDay(value.year, month, value.day),
            })
          }
          options={BIRTHDATE_MONTHS.map((month) => ({
            value: month.value,
            label: month.label,
          }))}
          selectedLabel={monthLabel ?? null}
          selectedValue={value.month}
        />
        <OptionMenu
          label="Day"
          onChange={(day) => onChange({ ...value, day })}
          options={birthDays(value.year, value.month).map((day) => ({
            value: day,
            label: String(day),
          }))}
          selectedLabel={value.day === null ? null : String(value.day)}
          selectedValue={value.day}
        />
        <OptionMenu
          label="Year"
          onChange={(year) =>
            onChange({
              ...value,
              year,
              day: clampBirthDay(year, value.month, value.day),
            })
          }
          options={birthYears().map((year) => ({
            value: year,
            label: String(year),
          }))}
          selectedLabel={value.year === null ? null : String(value.year)}
          selectedValue={value.year}
        />
      </View>
      <Text className="text-caption text-muted">
        You must be at least 13 years old.
      </Text>
      {error ? (
        <Text
          accessibilityLiveRegion="polite"
          className="text-body text-foreground"
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * Props for one birthdate menu.
 */
type OptionMenuProps = {
  /** Name of the menu, also the placeholder. */
  readonly label: string;
  /** Label of the current choice, or null when unset. */
  readonly selectedLabel: string | null;
  /** Current choice, or null when unset. */
  readonly selectedValue: number | null;
  /** Choices in menu order. */
  readonly options: readonly MenuOption[];
  /** Called with the chosen value. */
  readonly onChange: (value: number) => void;
};

/**
 * A button that opens a scrollable list of choices.
 */
function OptionMenu({
  label,
  selectedLabel,
  selectedValue,
  options,
  onChange,
}: OptionMenuProps) {
  const [open, setOpen] = useState(false);

  return (
    <View className="flex-1">
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        className="flex-row items-center justify-between rounded-md border border-line px-md py-sm"
        onPress={() => setOpen(true)}
      >
        <Text
          className={
            selectedLabel ? "text-body text-foreground" : "text-body text-muted"
          }
          numberOfLines={1}
        >
          {selectedLabel ?? label}
        </Text>
        <Text className="text-body text-muted">▾</Text>
      </Pressable>
      <Modal
        animationType="none"
        onRequestClose={() => setOpen(false)}
        transparent
        visible={open}
      >
        <View className="flex-1 justify-center px-lg" pointerEvents="auto">
          <Pressable
            accessibilityLabel={`Close ${label}`}
            className="absolute bottom-0 left-0 right-0 top-0 bg-overlay"
            onPress={() => setOpen(false)}
          />
          <View className="max-h-64 overflow-hidden rounded-md bg-background">
            <ScrollView>
              {options.map((option) => {
                const selected = option.value === selectedValue;
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    className={
                      selected ? "bg-accent px-md py-sm" : "px-md py-sm"
                    }
                    key={option.value}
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
