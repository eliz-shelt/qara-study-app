import { useRouter, type Href } from "expo-router";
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
import { FORGOT_PASSWORD_MESSAGES } from "../../src/features/auth/model/password-recovery";
import { useForgotPassword } from "../../src/features/auth/queries";

/**
 * Request a recovery link at `/forgot-password`.
 * The success sentence is the same whether or not the email has an account.
 */
export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { isSubmitting, submit } = useForgotPassword();
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [formMessage, setFormMessage] = useState<string | null>(null);

  /** Clears messages after the person edits the email. */
  function clearStatus(): void {
    setEmailError(undefined);
    setFormMessage(null);
  }

  /** Validates the email and asks Auth to send the link. */
  function onSubmit(): void {
    if (isSubmitting) {
      return;
    }

    submit({ email })
      .then((result) => {
        if (result.ok) {
          setEmailError(undefined);
          setFormMessage(result.formMessage);
          return;
        }
        setEmailError(result.fieldErrors.email);
        setFormMessage(result.formMessage ?? null);
      })
      .catch(() => {
        setFormMessage(FORGOT_PASSWORD_MESSAGES.couldNotSend);
      });
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScreenHeader
        onBack={() => {
          const href: unknown = "/sign-in";
          router.replace(href as Href);
        }}
        title="Reset password"
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >
        <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
          <View className="w-full max-w-xl self-center gap-lg px-lg pb-xl">
            <Text className="text-body text-foreground">
              {FORGOT_PASSWORD_MESSAGES.adminsOnly}
            </Text>
            <TextField
              autoComplete="email"
              error={emailError}
              keyboardType="email-address"
              label="Email"
              onChangeText={(value) => {
                setEmail(value);
                clearStatus();
              }}
              onSubmitEditing={onSubmit}
              returnKeyType="go"
              textContentType="emailAddress"
              value={email}
            />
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
              label={isSubmitting ? "Sending…" : "Send a link"}
              onPress={onSubmit}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
