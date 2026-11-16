import { Pressable, Text, View } from "react-native";

/**
 * Props for the bar at the top of a screen.
 */
export type ScreenHeaderProps = {
  /** Screen title. Rendered as a heading. */
  readonly title: string;
  /**
   * Returns to this screen's parent. Omitted on a screen that has no parent,
   * such as Studies.
   */
  readonly onBack?: () => void;
};

/**
 * Centered screen title, with a quiet Back control when this screen has a parent.
 * The title is a heading. Back is not a second primary button.
 */
export function ScreenHeader({ title, onBack }: ScreenHeaderProps) {
  return (
    <View className="px-lg pb-sm pt-md">
      {onBack ? (
        <Pressable
          accessibilityRole="button"
          className="-mx-sm self-start justify-center px-sm py-md"
          onPress={onBack}
        >
          <Text className="text-body text-accent">Back</Text>
        </Pressable>
      ) : null}
      <Text
        accessibilityRole="header"
        className="text-center text-display text-foreground"
      >
        {title}
      </Text>
    </View>
  );
}
