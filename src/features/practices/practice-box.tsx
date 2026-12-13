import { Pressable, Text } from "react-native";

/**
 * Props for one box on the Practices home or a discipline screen.
 */
export type PracticeBoxProps = {
  /** Main text of the box. */
  readonly title: string;
  /** Smaller text under the title, such as "Coming soon". */
  readonly caption?: string;
  /** Opens the box's screen. Omitted when the box cannot be opened. */
  readonly onPress?: () => void;
  /** Stretches the box to fill its parent, such as a grid cell. */
  readonly fill?: boolean;
};

/**
 * A bordered box that opens a discipline or a practice. Without `onPress`,
 * the box is disabled and its text is muted.
 */
export function PracticeBox({
  title,
  caption,
  onPress,
  fill = false,
}: PracticeBoxProps) {
  const disabled = onPress === undefined;
  const textColor = disabled ? "text-muted" : "text-foreground";
  const size = fill ? "flex-1 justify-center" : "";

  return (
    <Pressable
      accessibilityLabel={caption ? `${title}, ${caption}` : title}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      className={`items-center gap-xs rounded-md border border-line px-md py-lg ${size}`}
      disabled={disabled}
      onPress={onPress}
    >
      <Text className={`text-center text-body ${textColor}`}>{title}</Text>
      {caption ? (
        <Text className="text-center text-caption text-muted">{caption}</Text>
      ) : null}
    </Pressable>
  );
}
