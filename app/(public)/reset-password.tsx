import { Link, useRouter, type Href } from "expo-router";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../../src/components/button";
import { ScreenHeader } from "../../src/components/screen-header";
import { TextField } from "../../src/components/text-field";
import { RESET_PASSWORD_MESSAGES } from "../../src/features/auth/model/password-recovery";
import { PasswordRequirements } from "../../src/features/auth/password-requirements";
import {
  useNewPassword,
  useRecoveryVisit,
} from "../../src/features/auth/queries";
import { useAuthSession } from "../../src/features/auth/use-auth-session";

/**
 * Choose a new password at `/reset-password`.
 * The form stays hidden until this visit came from a recovery link.
 */
export default function ResetPasswordScreen() {
  const router = useRouter();
  const auth = useAuthSession();
  const visit = useRecoveryVisit();
  const { isSubmitting, submit } = useNewPassword();
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | undefined>(
    undefined,
  );
  const [formMessage, setFormMessage] = useState<string | null>(null);

  const sessionReady = auth.status !== "loading" && auth.hasSession;
  const showForm = visit === "ready" && sessionReady;
  const showExpired =
    visit === "expired" ||
    (visit === "ready" && auth.status !== "loading" && !auth.hasSession);

  /** Clears messages after the person edits the password. */
  function clearStatus(): void {
    setPasswordError(undefined);
    setFormMessage(null);
  }

  /** Validates the password and saves it. A weak password never calls Auth. */
  function onSubmit(): void {
    if (isSubmitting || !showForm) {
      return;
    }

    submit(password)
      .then((result) => {
        if (result.ok) {
          router.replace("/studies");
          return;
        }
        setPasswordError(result.fieldErrors.password);
        setFormMessage(result.formMessage ?? null);
      })
      .catch(() => {
        setFormMessage(RESET_PASSWORD_MESSAGES.couldNotSave);
      });
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScreenHeader
        onBack={() => {
          const href: unknown = "/sign-in";
          router.replace(href as Href);
        }}
        title="New password"
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >
        <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
          <View className="w-full max-w-xl self-center gap-lg px-lg pb-xl">
            {showExpired ? (
              <View className="gap-md">
                <Text className="text-body text-foreground">
                  {RESET_PASSWORD_MESSAGES.expired}
                </Text>
                <Link href="/forgot-password">
                  <Text className="text-body text-accent">
                    Request a new one
                  </Text>
                </Link>
              </View>
            ) : null}
            {showForm ? (
              <View className="gap-lg">
                <View className="gap-xs">
                  <TextField
                    autoComplete="password-new"
                    error={passwordError}
                    label="Password"
                    onChangeText={(value) => {
                      setPassword(value);
                      clearStatus();
                    }}
                    onSubmitEditing={onSubmit}
                    returnKeyType="go"
                    secureTextEntry
                    textContentType="newPassword"
                    value={password}
                  />
                  <PasswordRequirements password={password} />
                </View>
                {formMessage ? (
                  <Text
                    accessibilityLiveRegion="polite"
                    className="text-body text-foreground"
                  >
                    {formMessage}
                  </Text>
                ) : null}
                <Button
                  disabled={isSubmitting}
                  label={isSubmitting ? "Saving…" : "Save password"}
                  onPress={onSubmit}
                />
              </View>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
