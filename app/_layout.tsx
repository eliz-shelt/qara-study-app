import "../global.css";

import { QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { Text, View } from "react-native";

import { QaraMarkFooter } from "../src/components/qara-mark";
import { SessionGate } from "../src/features/auth/session-gate";
import { createQueryClient } from "../src/lib/query-client";
import { supabaseEnvError } from "../src/lib/supabase-env";

/**
 * Root navigator. Supplies TanStack Query and blocks startup without Supabase env.
 */
export default function RootLayout() {
  const [queryClient] = useState(() => createQueryClient());

  const body = supabaseEnvError ? (
    <View className="flex-1 items-center justify-center bg-background px-lg">
      <Text
        accessibilityRole="header"
        className="text-center text-display text-foreground"
      >
        Cannot start
      </Text>
      <Text className="text-body text-muted mt-sm text-center">
        {supabaseEnvError}
      </Text>
    </View>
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
