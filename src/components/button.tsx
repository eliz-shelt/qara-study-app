import { Pressable, Text } from "react-native";

/**
 * `regular` matches a text field, including the field's border.
 * `thick` sits between that and double height.
 */
export type ButtonSize = "regular" | "thick";

const BUTTON_PADDING: Record<ButtonSize, string> = {
  regular: "py-sm",
  thick: "py-lg",
};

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
  /** Vertical size. Defaults to the field-height button. */
  readonly size?: ButtonSize;
};

/**
 * Primary text button styled with theme tokens.
 */
export function Button({
  label,
  onPress,
  disabled = false,
  size = "regular",
}: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      className={`bg-accent border border-accent px-md ${BUTTON_PADDING[size]} rounded-md${disabled ? " opacity-50" : ""}`}
      disabled={disabled}
      onPress={onPress}
    >
      <Text className="text-body text-accent-foreground text-center">
        {label}
      </Text>
    </Pressable>
  );
}
