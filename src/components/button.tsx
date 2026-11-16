import { Pressable, Text } from "react-native";

/**
 * `regular` matches a text field, including the field's border.
 * `thick` sits between that and double height.
 */
export type ButtonSize = "regular" | "thick";

/**
 * `accent` is the teal primary action. `brown` is Sign Out.
 */
export type ButtonTone = "accent" | "brown";

const BUTTON_PADDING: Record<ButtonSize, string> = {
  regular: "py-sm",
  thick: "py-lg",
};

const BUTTON_SURFACE: Record<ButtonTone, string> = {
  accent: "bg-accent border-accent",
  brown: "bg-brown border-brown",
};

const BUTTON_LABEL: Record<ButtonTone, string> = {
  accent: "text-accent-foreground",
  brown: "text-background",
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
  /** Color. Defaults to the teal primary button. */
  readonly tone?: ButtonTone;
};

/**
 * Primary text button styled with theme tokens.
 */
export function Button({
  label,
  onPress,
  disabled = false,
  size = "regular",
  tone = "accent",
}: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      className={`${BUTTON_SURFACE[tone]} border px-md ${BUTTON_PADDING[size]} rounded-md${disabled ? " opacity-50" : ""}`}
      disabled={disabled}
      onPress={onPress}
    >
      <Text className={`text-body ${BUTTON_LABEL[tone]} text-center`}>
        {label}
      </Text>
    </Pressable>
  );
}
