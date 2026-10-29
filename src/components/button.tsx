import { Pressable, Text } from "react-native";

/**
 * Props for the shared text button.
 */
export type ButtonProps = {
  /** Visible label. */
  readonly label: string;
  /** Called when the button is pressed. */
  readonly onPress: () => void;
  /** When true, presses are ignored. */
  readonly disabled?: boolean;
};

/**
 * Primary text button styled with theme tokens.
 */
export function Button({ label, onPress, disabled = false }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      className={`bg-accent px-md py-sm rounded-md${disabled ? " opacity-50" : ""}`}
      disabled={disabled}
      onPress={onPress}
    >
      <Text className="text-body text-accent-foreground text-center">
        {label}
      </Text>
    </Pressable>
  );
}
