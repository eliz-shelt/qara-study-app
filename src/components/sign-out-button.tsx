import { useState } from "react";
import { Text, View } from "react-native";

import { SIGN_OUT_MESSAGES } from "../features/auth/model/sign-out";
import { useSignOut } from "../features/auth/queries";
import { useHasSession } from "../features/auth/use-has-session";
import { Button } from "./button";

/**
 * Brown Sign Out control. Hidden until a session exists. Shown on Profile.
 */
export function SignOutButton() {
  const hasSession = useHasSession();
  const { isSubmitting, submit } = useSignOut();
  const [message, setMessage] = useState<string | null>(null);

  /** Ends the session. A failure stays on this screen. */
  function onSignOut(): void {
    setMessage(null);
    submit().catch(() => {
      setMessage(SIGN_OUT_MESSAGES.couldNotSignOut);
    });
  }

  if (hasSession !== true) {
    return null;
  }

  return (
    <View className="items-end gap-sm">
      <Button
        disabled={isSubmitting}
        label={
          isSubmitting
            ? SIGN_OUT_MESSAGES.signingOut
            : SIGN_OUT_MESSAGES.signOut
        }
        onPress={onSignOut}
        tone="brown"
      />
      {message ? (
        <Text
          accessibilityLiveRegion="polite"
          className="text-body text-foreground"
        >
          {message}
        </Text>
      ) : null}
    </View>
  );
}
