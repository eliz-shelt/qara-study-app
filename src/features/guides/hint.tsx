import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { HINT_HIDE_LABEL, hintCopy, type HintId } from "./model/guides";

/**
 * Props for one help control.
 */
export type HintProps = {
  /** Which explanation to show. */
  readonly id: HintId;
};

/**
 * A help control that opens one explanation. It stays available after an
 * introduction is dismissed. Press works for touch, pointer, and keyboard.
 *
 * @param props - The explanation to show.
 * @param props.id - Which explanation.
 */
export function Hint({ id }: HintProps) {
  const [open, setOpen] = useState(false);
  const copy = hintCopy(id);

  /**
   * Opens or closes the explanation.
   */
  function onToggle(): void {
    setOpen((current) => !current);
  }

  return (
    <View className="w-full gap-xs">
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        className="self-start justify-center py-md"
        onPress={onToggle}
      >
        <Text className="text-caption text-accent">
          {open ? HINT_HIDE_LABEL : copy.label}
        </Text>
      </Pressable>
      {open ? (
        <Text className="text-body text-foreground">{copy.text}</Text>
      ) : null}
    </View>
  );
}
