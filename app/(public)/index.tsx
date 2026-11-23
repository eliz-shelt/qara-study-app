import { Link, useLocalSearchParams } from "expo-router";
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
import { QaraMark } from "../../src/components/qara-mark";
import { TextField } from "../../src/components/text-field";
import { signUpHref } from "../../src/features/auth/model/session-gate";
import { SIGN_IN_MESSAGES } from "../../src/features/auth/model/sign-in";
import type { SignInField } from "../../src/features/auth/model/sign-in";
import { useSignIn } from "../../src/features/auth/queries";
import { readRequiredParam } from "../../src/lib/route-params";

/**
 * Signed-out home at `/`. Signing in creates a session; the session gate
 * then opens `returnTo` or `/studies`.
 */
export default function IndexScreen() {
  const params = useLocalSearchParams<{ returnTo?: string | string[] }>();
  const returnTo = readRequiredParam(params.returnTo);
  const createAccountHref = signUpHref(
    returnTo.ok ? returnTo.value : undefined,
  );
  const { isSubmitting, submit } = useSignIn();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<SignInField, string>>
  >({});
  const [formMessage, setFormMessage] = useState<string | null>(null);

  /** Clears messages after the user edits the form. */
  function clearStatus(): void {
    setFieldErrors({});
    setFormMessage(null);
  }

  /** Validates the form and signs in. */
  function onSubmit(): void {
    if (isSubmitting) {
      return;
    }

    submit({ email, password })
      .then((result) => {
        if (result.ok) {
          setPassword("");
          setFieldErrors({});
          setFormMessage(null);
          return;
        }
        setFieldErrors(result.fieldErrors);
        setFormMessage(result.formMessage ?? null);
      })
      .catch(() => {
        setFormMessage(SIGN_IN_MESSAGES.couldNotSignIn);
      });
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >
        <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
          <View className="w-full max-w-xl self-center gap-lg px-lg py-xl">
            <QaraMark size="arrival" />
            <Text
              accessibilityRole="header"
              className="text-center text-mark text-foreground"
            >
              Qara
            </Text>
            <Text className="text-body text-foreground text-center">
              {SIGN_IN_MESSAGES.welcome}
            </Text>
            <Text className="text-caption text-muted text-center">
              Bible study for small groups
            </Text>
            <TextField
              autoComplete="email"
              error={fieldErrors.email}
              keyboardType="email-address"
              label="Email"
              onChangeText={(value) => {
                setEmail(value);
                clearStatus();
              }}
              textContentType="emailAddress"
              value={email}
            />
            <TextField
              autoComplete="current-password"
              error={fieldErrors.password}
              label="Password"
              onChangeText={(value) => {
                setPassword(value);
                clearStatus();
              }}
              onSubmitEditing={onSubmit}
              returnKeyType="go"
              secureTextEntry
              textContentType="password"
              value={password}
            />
            <Link href="/forgot-password">
              <Text className="text-body text-accent">Forgot password</Text>
            </Link>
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
              label={isSubmitting ? "Signing In…" : "Sign In"}
              onPress={onSubmit}
            />
            <View className="flex-row flex-wrap justify-center">
              <Text className="text-body text-foreground">New to Qara? </Text>
              <Link href={createAccountHref}>
                <Text className="text-body text-accent">Create an account</Text>
              </Link>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
