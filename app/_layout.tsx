import "../global.css";

import { QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { useState, type ReactNode } from "react";
import { Text, View } from "react-native";

import {
  NAV_RING_CLEARANCE_CLASS,
  QaraMarkFooter,
} from "../src/components/qara-mark";
import { SessionGate } from "../src/features/auth/session-gate";
import { useHasSession } from "../src/features/auth/use-has-session";
import { MONTSERRAT } from "../src/lib/montserrat";
import { createQueryClient } from "../src/lib/query-client";
import { supabaseEnvError } from "../src/lib/supabase-env";
import { useVisibleAppHeight } from "../src/lib/use-visible-app-height";

/**
 * Startup failure. Shown before the session gate.
 *
 * @param props - The heading and the reason.
 * @param props.title - Short heading.
 * @param props.message - What failed.
 */
function StartupMessage({
  title,
  message,
}: {
  readonly title: string;
  readonly message: string;
}) {
  return (
    <View className="flex-1 items-center justify-center bg-background px-lg">
      <Text
        accessibilityRole="header"
        className="text-center text-display text-foreground"
      >
        {title}
      </Text>
      <Text className="text-body text-muted mt-sm text-center">{message}</Text>
    </View>
  );
}

/**
 * Page column and footer. On a wide screen the page ends at the top of the
 * nav ring so the arc does not cover the last controls. The bar stays at the
 * bottom of the visible screen.
 *
 * @param props - The navigator body.
 * @param props.children - Session gate, or a startup message.
 */
function AppChrome({ children }: { readonly children: ReactNode }) {
  const hasSession = useHasSession();
  useVisibleAppHeight();

  return (
    <View className="flex-1 bg-background">
      <View
        className={`flex-1 overflow-hidden ${hasSession === true ? NAV_RING_CLEARANCE_CLASS : ""}`}
      >
        {children}
      </View>
      <QaraMarkFooter />
    </View>
  );
}

/**
 * Root navigator. Supplies TanStack Query and blocks startup without Supabase env
 * or the Montserrat faces.
 */
export default function RootLayout() {
  const [queryClient] = useState(() => createQueryClient());
  const [fontsLoaded, fontError] = useFonts(MONTSERRAT);

  if (!supabaseEnvError && !fontError && !fontsLoaded) {
    return <View className="flex-1 bg-background" />;
  }

  const body = supabaseEnvError ? (
    <StartupMessage message={supabaseEnvError} title="Cannot start" />
  ) : fontError ? (
    <StartupMessage
      message="Could not load the typeface. Try again."
      title="Cannot start"
    />
  ) : (
    <QueryClientProvider client={queryClient}>
      <SessionGate />
    </QueryClientProvider>
  );

  return <AppChrome>{body}</AppChrome>;
}
