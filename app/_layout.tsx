import "../global.css";

import { QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { useState } from "react";
import { Text, View } from "react-native";

import { QaraMarkFooter } from "../src/components/qara-mark";
import { SessionGate } from "../src/features/auth/session-gate";
import { OPEN_SANS } from "../src/lib/open-sans";
import { createQueryClient } from "../src/lib/query-client";
import { supabaseEnvError } from "../src/lib/supabase-env";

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
 * Root navigator. Supplies TanStack Query and blocks startup without Supabase env
 * or the Open Sans faces.
 */
export default function RootLayout() {
  const [queryClient] = useState(() => createQueryClient());
  const [fontsLoaded, fontError] = useFonts(OPEN_SANS);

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

  return (
    <View className="flex-1 bg-background">
      <View className="flex-1 overflow-hidden">{body}</View>
      <QaraMarkFooter />
    </View>
  );
}
