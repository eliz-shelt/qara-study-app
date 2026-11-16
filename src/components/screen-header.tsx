import { Text, View } from "react-native";

/**
 * Props for the bar at the top of a screen.
 */
export type ScreenHeaderProps = {
  /** Screen title. Rendered as a heading. */
  readonly title: string;
};

/**
 * Centered screen title. The title is a heading on every screen that uses this bar.
 */
export function ScreenHeader({ title }: ScreenHeaderProps) {
  return (
    <View className="px-lg pb-sm pt-md">
      <Text
        accessibilityRole="header"
        className="text-center text-display text-foreground"
      >
        {title}
      </Text>
    </View>
  );
}
