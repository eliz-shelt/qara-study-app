import { Pressable, Text, View } from "react-native";

/**
 * Props for the square a checkbox draws.
 */
export type CheckboxBoxProps = {
  /** Whether the box is checked. */
  readonly checked: boolean;
  /** Name read by assistive technology. */
  readonly accessibilityLabel: string;
  /** Called when the box is pressed. */
  readonly onPress: () => void;
  /** True while the choice cannot change. */
  readonly disabled?: boolean;
};

/**
 * The checkable square on its own, for a label that holds its own controls.
 *
 * @param props - The box state and handler.
 */
export function CheckboxBox({
  checked,
  accessibilityLabel,
  onPress,
  disabled = false,
}: CheckboxBoxProps) {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      aria-checked={checked}
      className={`mt-xs min-h-6 min-w-6 items-center justify-center rounded-sm border border-foreground px-xs ${
        checked ? "bg-accent" : "bg-background"
      }`}
      disabled={disabled}
      onPress={onPress}
    >
      {checked ? (
        <Text className="text-body text-accent-foreground">✓</Text>
      ) : null}
    </Pressable>
  );
}

/**
 * Props for a checkbox with a plain label.
 */
export type CheckboxProps = {
  /** Whether the box is checked. */
  readonly checked: boolean;
  /** Words beside the box. Pressing them also toggles it. */
  readonly label: string;
  /** Called with the next value. */
  readonly onChange: (checked: boolean) => void;
  /** True while the choice cannot change. */
  readonly disabled?: boolean;
};

/**
 * A checkbox whose label is plain text.
 *
 * @param props - The value, label, and handler.
 */
export function Checkbox({
  checked,
  label,
  onChange,
  disabled = false,
}: CheckboxProps) {
  /** Flips the value unless the box is disabled. */
  function toggle(): void {
    if (!disabled) {
      onChange(!checked);
    }
  }

  return (
    <View className="flex-row items-start gap-sm">
      <CheckboxBox
        accessibilityLabel={label}
        checked={checked}
        disabled={disabled}
        onPress={toggle}
      />
      <Text className="flex-1 text-body text-foreground" onPress={toggle}>
        {label}
      </Text>
    </View>
  );
}
