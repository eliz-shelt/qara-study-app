import { useState } from "react";
import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../../../src/components/button";
import { SIGN_OUT_MESSAGES } from "../../../src/features/auth/model/sign-out";
import { useSignOut } from "../../../src/features/auth/queries";
import { useSignedInEmail } from "../../../src/features/auth/use-signed-in-email";

/**
 * Studies list at `/studies`. The list itself arrives in a later step.
 * The email is the current session, so the next sign-in replaces it.
 */
export default function StudiesScreen() {
  const email = useSignedInEmail();
  const { isSubmitting, submit } = useSignOut();
  const [formMessage, setFormMessage] = useState<string | null>(null);

  /** Ends the session. A failure stays on this screen. */
  function onSignOut(): void {
    setFormMessage(null);
    submit().catch(() => {
      setFormMessage(SIGN_OUT_MESSAGES.couldNotSignOut);
    });
  }

  return (
    <SafeAreaView className="flex-1 items-center justify-center bg-background px-lg">
      <View className="w-full max-w-xl items-center gap-md">
        <Text className="text-display text-foreground text-center">
          Studies
        </Text>
        <Text className="text-body text-muted text-center">Coming soon.</Text>
        {email ? (
          <Text className="text-caption text-muted text-center">
            Signed in as {email}
          </Text>
        ) : null}
        {formMessage ? (
          <Text
            accessibilityLiveRegion="polite"
            className="text-body text-foreground text-center"
          >
            {formMessage}
          </Text>
        ) : null}
        <Button
          disabled={isSubmitting}
          label={isSubmitting ? "Signing out…" : "Sign out"}
          onPress={onSignOut}
        />
      </View>
    </SafeAreaView>
  );
}
