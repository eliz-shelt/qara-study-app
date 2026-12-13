import {
  Stack,
  useGlobalSearchParams,
  usePathname,
  useRouter,
  type Href,
} from "expo-router";
import { useEffect } from "react";
import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { LoadingMessage } from "../../components/loading-message";
import { resolveGateDestination } from "./model/session-gate";
import { useAuthSession } from "./use-auth-session";
import { useClearQueryCacheOnUserChange } from "./use-clear-query-cache-on-user-change";

/**
 * Root navigator. Mounts protected screens only while signed in, and sends a
 * signed-in user off the signed-out entry screens to `returnTo` or `/studies`.
 */
export function SessionGate() {
  const pathname = usePathname();
  const { returnTo } = useGlobalSearchParams<{ returnTo?: string }>();
  const router = useRouter();
  const auth = useAuthSession();
  const hasSession = auth.status === "loading" ? null : auth.hasSession;
  useClearQueryCacheOnUserChange(
    auth.status === "loading" ? null : auth.userId,
  );

  useEffect(() => {
    if (hasSession === null) {
      return;
    }
    const destination = resolveGateDestination({
      pathname,
      hasSession,
      returnTo,
    });
    if (destination) {
      // Typed routes are generated locally (`.expo/types`) but not in CI, where
      // `Href` is plain `string`. Widening to `unknown` first keeps the
      // assertion necessary in both environments.
      const href: unknown = destination;
      void router.replace(href as Href);
    }
  }, [hasSession, pathname, returnTo, router]);

  if (auth.status === "loading") {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-background px-lg">
        <LoadingMessage message="Loading" tone="display" />
      </SafeAreaView>
    );
  }

  return (
    <View className="flex-1 bg-background">
      {auth.status === "error" ? (
        <SafeAreaView edges={["top"]}>
          <Text className="text-body text-muted px-lg text-center">
            {auth.message}
          </Text>
        </SafeAreaView>
      ) : null}
      <View className="flex-1">
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Protected guard={auth.hasSession}>
            <Stack.Screen name="(app)" />
          </Stack.Protected>
        </Stack>
      </View>
    </View>
  );
}
