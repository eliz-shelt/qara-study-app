import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ScreenHeader } from "../../components/screen-header";

/**
 * Props for the shared Practices screen chrome.
 */
export type PracticesFrameProps = {
  /** Screen title. */
  readonly title: string;
  /** Returns to the parent screen. Omitted on the Practices home. */
  readonly onBack?: () => void;
  /** Widens the column for a grid. Defaults to the reading width. */
  readonly wide?: boolean;
  /** Page body. */
  readonly children: ReactNode;
};

/**
 * Header, then a centered scrolling column for a Practices screen.
 */
export function PracticesFrame({
  title,
  onBack,
  wide = false,
  children,
}: PracticesFrameProps) {
  const maxWidth = wide ? "max-w-4xl" : "max-w-xl";

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScreenHeader onBack={onBack} title={title} />
      <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
        <View className={`w-full ${maxWidth} self-center gap-md px-lg py-lg`}>
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
