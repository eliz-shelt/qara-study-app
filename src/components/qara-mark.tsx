import { useRouter, type Href } from "expo-router";
import { Image, Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useHasSession } from "../features/auth/use-has-session";
import { AppNav } from "./app-nav";

/**
 * Circle around the centered footer mark. Its center is the bar's top line.
 * Only the upper arc is drawn; the outline below that line is clipped.
 */
const NAV_MARK_CLASS = "h-nav-ring w-nav-ring";

/**
 * Inset for the page above the bar on a wide screen. The ring is centered on
 * the line, so this is its upper half. A phone has no rising ring.
 */
export const NAV_RING_CLEARANCE_CLASS = "sm:pb-nav-ring-rise";

const LOGO = require("../../assets/qara-logo.png") as number;

/**
 * Landing is the large tree on the signed-out home.
 * Footer is the small tree under every screen.
 */
const MARK_CLASS = {
  landing: "h-landing-mark w-landing-mark self-center",
  footer: "h-10 w-10 self-center",
  nav: "h-nav-mark w-nav-mark",
} as const;

/**
 * The Qara tree. The word Qara on the landing screen carries the name,
 * so this image is not announced again.
 *
 * @param props - Which size to draw.
 * @param props.size - `landing`, `footer`, or the larger `nav` circle.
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
 * Footer tree. Opens the landing page. The image stays unnamed because
 * this control announces Qara.
 *
 * @param props - Which footer size to draw.
 * @param props.size - The small tree, or the larger tree in the wide-screen ring.
 */
function LandingMarkLink({ size }: { readonly size: "footer" | "nav" }) {
  const router = useRouter();

  /** Opens the landing page without stacking a copy of the current screen. */
  function openLanding(): void {
    const href: unknown = "/";
    router.navigate(href as Href);
  }

  return (
    <Pressable
      accessibilityLabel="Qara"
      accessibilityRole="link"
      className={size === "footer" ? "self-center" : undefined}
      onPress={openLanding}
    >
      <QaraMark size={size} />
    </Pressable>
  );
}

/**
 * Small tree above the home indicator. While a session exists, the menu
 * fills the bar. On a wide screen the tree sits in a circle on the top line,
 * halfway above it, and the page is inset by {@link NAV_RING_CLEARANCE_CLASS}.
 * On a phone the tree stays inside the bar so the labels keep the width.
 * One instance sits under the root navigator. The tree opens the landing page.
 */
export function QaraMarkFooter() {
  const hasSession = useHasSession();

  if (hasSession !== true) {
    return (
      <SafeAreaView className="bg-background px-lg pb-sm" edges={["bottom"]}>
        <LandingMarkLink size="footer" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      className="z-10 overflow-visible bg-background"
      edges={["bottom"]}
    >
      <View className="relative overflow-visible border-t border-line">
        <View className="items-center pt-sm sm:hidden">
          <LandingMarkLink size="footer" />
        </View>
        <View
          className="absolute left-1/2 top-0 z-10 hidden -translate-x-1/2 -translate-y-1/2 sm:flex"
          pointerEvents="box-none"
        >
          <View
            className={`relative ${NAV_MARK_CLASS} items-center justify-center`}
            pointerEvents="box-none"
          >
            <View
              className="absolute inset-x-0 top-0 h-1/2 overflow-hidden"
              pointerEvents="none"
            >
              <View
                className={`${NAV_MARK_CLASS} rounded-full border border-line bg-background`}
              />
            </View>
            <LandingMarkLink size="nav" />
          </View>
        </View>
        <View className="px-sm pb-sm sm:px-lg">
          <AppNav />
        </View>
      </View>
    </SafeAreaView>
  );
}
