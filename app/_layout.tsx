import "../global.css";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { SessionGate } from "../src/features/auth/session-gate";
import { supabaseEnvError } from "../src/lib/supabase-env";

/**
 * Root navigator. Supplies TanStack Query and blocks startup without Supabase env.
 */
export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient());

  if (supabaseEnvError) {
    return (
      <View className="flex-1 items-center justify-center bg-background px-lg">
        <Text className="text-display text-foreground">Cannot start</Text>
        <Text className="text-body text-muted mt-sm text-center">
          {supabaseEnvError}
        </Text>
      </View>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <SessionGate>
        <Stack screenOptions={{ headerShown: false }} />
      </SessionGate>
    </QueryClientProvider>
  );
}
