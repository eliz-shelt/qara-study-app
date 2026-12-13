import { Pressable, Text } from "react-native";

/**
 * Props for {@link TagChip}.
 */
export type TagChipProps = {
  /** Tag text. */
  readonly tag: string;
  /** Toggles the tag in a filter. Omitted when the chip is only a label. */
  readonly onPress?: () => void;
  /** Draws the chip as chosen. Only meaningful with `onPress`. */
  readonly selected?: boolean;
};

/**
 * A small bordered tag. With `onPress`, it is a toggle that fills with the
 * accent color while selected.
 */
export function TagChip({ tag, onPress, selected = false }: TagChipProps) {
  const colors = selected
    ? "border-accent bg-accent text-accent-foreground"
    : "border-line text-muted";
  const chipClass = `rounded-sm border px-sm py-xs text-caption ${colors}`;

  if (onPress === undefined) {
    return <Text className={chipClass}>{tag}</Text>;
  }

  return (
    <Pressable
      accessibilityLabel={tag}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
    >
      <Text className={chipClass}>{tag}</Text>
    </Pressable>
  );
}
