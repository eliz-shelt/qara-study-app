import { usePathname, useRouter } from "expo-router";
import { type ReactNode, useEffect } from "react";
import { Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { sessionGateRedirect } from "./model/session-gate";
import { useAuthSession } from "./use-auth-session";

/**
 * Props for the root session gate.
 */
export type SessionGateProps = {
  /** Navigator and screens to show after the first auth read. */
  readonly children: ReactNode;
};

/**
 * Redirects on auth session changes. Hides the tree until the session is known.
 */
export function SessionGate({ children }: SessionGateProps) {
  const pathname = usePathname();
  const router = useRouter();
  const auth = useAuthSession();
  const hasSession = auth.status === "loading" ? null : auth.hasSession;

  useEffect(() => {
    if (hasSession === null) {
      return;
    }
    const dest = sessionGateRedirect(pathname, hasSession);
    if (dest) {
      router.replace(dest);
    }
  }, [hasSession, pathname, router]);

  if (auth.status === "loading") {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-background px-lg">
        <Text className="text-display text-foreground text-center">
          Loading
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <>
      {auth.status === "error" ? (
        <SafeAreaView className="bg-background">
          <Text className="text-body text-muted px-lg text-center">
            {auth.message}
          </Text>
        </SafeAreaView>
      ) : null}
      {children}
    </>
  );
}
