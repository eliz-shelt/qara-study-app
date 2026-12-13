import type { ReactNode } from "react";
import { Text, View } from "react-native";

import { Button } from "./button";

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
  /**
   * Sits at the top right. Omitted when this screen has no help.
   */
  readonly help?: ReactNode;
};

/**
 * Centered screen title. Back, when this screen has a parent, is the button
 * at the top left. Help, when present, is the button at the top right.
 */
export function ScreenHeader({ title, onBack, help }: ScreenHeaderProps) {
  const showActions = onBack !== undefined || help != null;
  return (
    <View className="px-lg pb-sm pt-md">
      {showActions ? (
        <View
          className={`mb-sm flex-row items-center ${onBack ? "justify-between" : "justify-end"}`}
        >
          {onBack ? <Button label="Back" onPress={onBack} /> : null}
          {help}
        </View>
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
