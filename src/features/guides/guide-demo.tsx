import { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../../components/button";
import type { GuideStep } from "./model/guides";

/**
 * Share of the screen the card text may use before it scrolls.
 * The action stays below the scroll, so large text can still reach it.
 */
const GUIDE_TEXT_SCREEN_FRACTION = 0.45;

/**
 * Props for one introduction.
 */
export type GuideDemoProps = {
  /** Cards, in order. An empty list renders nothing. */
  readonly steps: readonly GuideStep[];
  /** Called when the person finishes the last card or skips. */
  readonly onDone: () => void;
};

/**
 * A short introduction over the screen. Skip and the system back control
 * close it. The dim layer does not, so a stray tap does not dismiss it.
 *
 * @param props - The cards and the close handler.
 * @param props.steps - Cards, in order.
 * @param props.onDone - Closes the introduction for this account on this device.
 */
export function GuideDemo({ steps, onDone }: GuideDemoProps) {
  const [index, setIndex] = useState(0);
  const { height } = useWindowDimensions();
  const step = steps[index] ?? steps[0];
  if (step === undefined) {
    return null;
  }
  const last = index >= steps.length - 1;

  /**
   * Moves to the next card, or closes the introduction on the last card.
   */
  function onAdvance(): void {
    if (last) {
      onDone();
      return;
    }
    setIndex(index + 1);
  }

  return (
    <Modal animationType="none" onRequestClose={onDone} transparent visible>
      <SafeAreaView
        accessibilityViewIsModal
        className="flex-1 justify-end px-lg pb-lg"
        edges={["top", "bottom"]}
      >
        <View
          accessibilityElementsHidden
          className="absolute bottom-0 left-0 right-0 top-0 bg-overlay"
          importantForAccessibility="no-hide-descendants"
        />
        <View className="gap-md rounded-md border border-line bg-background p-lg">
          <ScrollView
            style={{ maxHeight: height * GUIDE_TEXT_SCREEN_FRACTION }}
          >
            <View accessibilityLiveRegion="polite" className="gap-sm">
              <Text
                accessibilityRole="header"
                className="text-body text-foreground"
              >
                {step.title}
              </Text>
              <Text className="text-body text-foreground">{step.body}</Text>
            </View>
          </ScrollView>
          <Text className="text-caption text-muted">
            {index + 1} of {steps.length}
          </Text>
          <View className="flex-row flex-wrap items-center gap-lg">
            <Button label={last ? "Got it" : "Next"} onPress={onAdvance} />
            {last ? null : (
              <Pressable
                accessibilityRole="button"
                className="justify-center py-md"
                onPress={onDone}
              >
                <Text className="text-body text-accent">Skip</Text>
              </Pressable>
            )}
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}
