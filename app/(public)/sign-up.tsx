import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../../src/components/button";
import { BirthdateField } from "../../src/features/auth/birthdate-field";
import { formatBirthdate } from "../../src/features/auth/model/birthdate";
import type { BirthdateParts } from "../../src/features/auth/model/birthdate";
import {
  isPasswordValid,
  passwordChecks,
  SIGN_UP_MESSAGES,
} from "../../src/features/auth/model/sign-up";
import { SocialContractField } from "../../src/features/auth/social-contract-field";
import type { SignUpField } from "../../src/features/auth/model/sign-up";
import { useSignUp } from "../../src/features/auth/queries";

/**
 * Props for one labeled text field on the sign-up form.
 */
type SignUpTextFieldProps = {
  /** Visible label and accessibility name. */
  readonly label: string;
  /** Current value. */
  readonly value: string;
  /** Called with the field's new text. */
  readonly onChangeText: (value: string) => void;
  /** Shown under the field when present. */
  readonly error?: string | undefined;
  /** Hides the value when true. */
  readonly secureTextEntry?: boolean;
  /** Platform autofill hint. */
  readonly autoComplete?: "email" | "password-new" | "username" | "off";
  /** Keyboard layout. */
  readonly keyboardType?: "default" | "email-address";
  /** Example shown while the field is empty. */
  readonly placeholder?: string;
  /** Extra description for the accessibility tree. */
  readonly hint?: string;
};

/**
 * Account creation at `/sign-up`. One Auth call creates both profile rows.
 */
export default function SignUpScreen() {
  const { isSubmitting, submit } = useSignUp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [birthdateParts, setBirthdateParts] = useState<BirthdateParts>({
    year: null,
    month: null,
    day: null,
  });
  const birthdate = formatBirthdate(birthdateParts);
  const [acceptedSocialContract, setAcceptedSocialContract] = useState(false);
  const [created, setCreated] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<SignUpField, string>>
  >({});
  const [formMessage, setFormMessage] = useState<string | null>(null);

  /** Clears messages after the user edits the form. */
  function clearStatus(): void {
    setFieldErrors({});
    setFormMessage(null);
  }

  const passwordValid = isPasswordValid(password);

  /** Validates the form and creates the account. */
  function onSubmit(): void {
    if (isSubmitting || created || !isPasswordValid(password)) {
      return;
    }

    submit({
      email,
      password,
      displayName,
      birthdate,
      acceptedSocialContract,
    })
      .then((result) => {
        if (result.ok) {
          setPassword("");
          setFieldErrors({});
          setFormMessage(SIGN_UP_MESSAGES.created);
          setCreated(true);
          return;
        }
        setFieldErrors(result.fieldErrors);
        setFormMessage(result.formMessage ?? null);
      })
      .catch(() => {
        setFormMessage(SIGN_UP_MESSAGES.couldNotCreate);
      });
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >
        <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
          <View className="w-full max-w-xl self-center gap-md px-lg py-lg">
            <Text className="text-display text-foreground">Sign up</Text>
            <SignUpTextField
              autoComplete="email"
              error={fieldErrors.email}
              keyboardType="email-address"
              label="Email"
              onChangeText={(value) => {
                setEmail(value);
                clearStatus();
              }}
              value={email}
            />
            <View className="gap-xs">
              <SignUpTextField
                autoComplete="password-new"
                label="Password"
                onChangeText={(value) => {
                  setPassword(value);
                  clearStatus();
                }}
                secureTextEntry
                value={password}
              />
              <PasswordRequirements password={password} />
            </View>
            <SignUpTextField
              autoComplete="username"
              error={fieldErrors.displayName}
              label="Display name"
              onChangeText={(value) => {
                setDisplayName(value);
                clearStatus();
              }}
              value={displayName}
            />
            <BirthdateField
              error={fieldErrors.birthdate}
              onChange={(value) => {
                setBirthdateParts(value);
                clearStatus();
              }}
              value={birthdateParts}
            />
            <SocialContractField
              accepted={acceptedSocialContract}
              error={fieldErrors.acceptedSocialContract}
              onChange={(accepted) => {
                setAcceptedSocialContract(accepted);
                clearStatus();
              }}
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
              disabled={isSubmitting || created || !passwordValid}
              label={isSubmitting ? "Creating account…" : "Create account"}
              onPress={onSubmit}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/**
 * Password rules under the field. Unmet rules stay quiet until the person types.
 */
function PasswordRequirements({ password }: { readonly password: string }) {
  const started = password.length > 0;

  return (
    <View accessibilityLiveRegion="polite">
      {passwordChecks(password).map((check) => (
        <Text
          className={
            started && !check.met
              ? "text-caption text-foreground"
              : "text-caption text-muted"
          }
          key={check.id}
        >
          {check.met ? `✓ ${check.label}` : check.label}
        </Text>
      ))}
    </View>
  );
}

/**
 * Labeled text field used by the sign-up form.
 */
function SignUpTextField({
  label,
  value,
  onChangeText,
  error,
  secureTextEntry = false,
  autoComplete = "off",
  keyboardType = "default",
  placeholder,
  hint,
}: SignUpTextFieldProps) {
  return (
    <View className="gap-xs">
      <Text className="text-body text-foreground">{label}</Text>
      <TextInput
        accessibilityHint={hint}
        accessibilityLabel={label}
        autoCapitalize="none"
        autoComplete={autoComplete}
        autoCorrect={false}
        className="rounded-md border border-line px-md py-sm text-body text-foreground placeholder:text-muted"
        keyboardType={keyboardType}
        onChangeText={onChangeText}
        placeholder={placeholder}
        secureTextEntry={secureTextEntry}
        value={value}
      />
      {error ? (
        <Text
          accessibilityLiveRegion="polite"
          className="text-body text-foreground"
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}
