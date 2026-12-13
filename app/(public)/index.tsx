import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../../src/components/button";
import { QaraMark } from "../../src/components/qara-mark";
import {
  LANDING_MESSAGES,
  landingAudienceLayout,
  landingNext,
} from "../../src/features/auth/model/landing";
import type { LandingAudience } from "../../src/features/auth/model/landing";
import {
  SIGNED_IN_HOME,
  signInHref,
} from "../../src/features/auth/model/session-gate";
import { useHasSession } from "../../src/features/auth/use-has-session";
import { readRequiredParam } from "../../src/lib/route-params";

/**
 * Home at `/`. The page looks the same with or without a session.
 * Get Started opens Studies when a session exists, and sign-in otherwise.
 * The footer tree opens this page.
 */
export default function LandingScreen() {
  const router = useRouter();
  const hasSession = useHasSession();
  const params = useLocalSearchParams<{ returnTo?: string | string[] }>();
  const returnTo = readRequiredParam(params.returnTo);
  const safeReturn = returnTo.ok ? returnTo.value : undefined;

  /** Opens Studies for a session, and the sign-in form otherwise. */
  function onGetStarted(): void {
    if (landingNext(hasSession === true) === "studies") {
      const href: unknown = SIGNED_IN_HOME;
      router.navigate(href as Href);
      return;
    }
    const href: unknown = signInHref(safeReturn);
    router.push(href as Href);
  }

  const audiences = landingAudienceLayout();

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView className="flex-1">
        <View className="w-full max-w-4xl self-center gap-xl px-lg py-xl">
          <View className="w-full max-w-xl self-center gap-lg">
            <QaraMark size="landing" />
            <Text
              accessibilityRole="header"
              className="text-center text-mark text-foreground"
            >
              Qara
            </Text>
            <Text className="text-center text-body text-foreground">
              {LANDING_MESSAGES.welcome}
            </Text>
            <Button
              label={LANDING_MESSAGES.getStarted}
              onPress={onGetStarted}
            />
          </View>
          <View className="w-full border-t border-line" />
          <View className="w-full max-w-xl self-center gap-md">
            <Text
              accessibilityRole="header"
              className="text-center text-section text-foreground"
            >
              {LANDING_MESSAGES.aboutTitle}
            </Text>
            <Text
              className="text-center text-body italic text-foreground"
              style={{ writingDirection: "ltr" }}
            >
              {"\u200E"}
              <Text>{LANDING_MESSAGES.headword}</Text>
              {` ${LANDING_MESSAGES.gloss} ${LANDING_MESSAGES.origin}`}
            </Text>
            <Text className="text-body text-foreground">
              {LANDING_MESSAGES.about}
            </Text>
          </View>
          <View className="w-full gap-lg">
            <View className="w-full flex-col gap-lg sm:flex-row">
              {audiences.columns.map((audience) => (
                <AudienceBox audience={audience} key={audience.id} />
              ))}
            </View>
            <View className="w-full sm:w-1/2 sm:self-center">
              <AudienceBox audience={audiences.centered} />
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/**
 * One rectangular landing box.
 *
 * @param props - The audience copy.
 * @param props.audience - Title and body for this box.
 */
function AudienceBox({ audience }: { readonly audience: LandingAudience }) {
  return (
    <View className="flex-1 gap-sm rounded-md border border-line px-lg py-lg">
      <Text
        accessibilityRole="header"
        className="text-center text-passage font-bold text-foreground"
      >
        {audience.title}
      </Text>
      <Text className="text-body text-foreground">{audience.body}</Text>
    </View>
  );
}
