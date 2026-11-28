import { Image, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useHasSession } from "../features/auth/use-has-session";
import { AppNav } from "./app-nav";

const LOGO = require("../../assets/qara-logo.png") as number;

/**
 * Arrival is the tree at the top of the signed-out screen.
 * Footer is the small tree under every screen.
 */
const MARK_CLASS = {
  arrival: "h-40 w-40 self-center",
  footer: "h-10 w-10 self-center",
} as const;

/**
 * The Qara tree. The word Qara on the arrival screen carries the name,
 * so this image is not announced again.
 *
 * @param props - Which size to draw.
 * @param props.size - `arrival` or `footer`.
 */
export function QaraMark({ size }: { readonly size: keyof typeof MARK_CLASS }) {
  return (
    <View className={MARK_CLASS[size]}>
      <Image
        accessibilityElementsHidden
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        resizeMode="contain"
        source={LOGO}
        style={{ width: "100%", height: "100%" }}
      />
    </View>
  );
}

/**
 * Small tree above the home indicator. While a session exists, the bottom
 * menu sits beside it. One instance sits under the root navigator.
 */
export function QaraMarkFooter() {
  const hasSession = useHasSession();

  if (hasSession !== true) {
    return (
      <SafeAreaView className="bg-background px-lg pb-sm" edges={["bottom"]}>
        <QaraMark size="footer" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="bg-background px-lg pb-sm" edges={["bottom"]}>
      <View className="flex-row items-center gap-sm border-t border-line pt-sm">
        <AppNav />
        <QaraMark size="footer" />
      </View>
    </SafeAreaView>
  );
}
