import { Text, TextInput, View } from "react-native";

/**
 * Props for a labeled text field.
 */
export type TextFieldProps = {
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
  readonly autoComplete?:
    | "email"
    | "password"
    | "password-new"
    | "current-password"
    | "username"
    | "off";
  /** Keyboard layout. */
  readonly keyboardType?: "default" | "email-address";
  /** Example shown while the field is empty. */
  readonly placeholder?: string;
  /** Extra description for the accessibility tree. */
  readonly hint?: string;
  /** iOS autofill content type. */
  readonly textContentType?:
    "emailAddress" | "password" | "newPassword" | "username" | "none";
  /** Called when the keyboard submit key is pressed. */
  readonly onSubmitEditing?: () => void;
  /** Label for the keyboard submit key. */
  readonly returnKeyType?: "done" | "next" | "go";
};

/**
 * Labeled text field used by account forms.
 */
export function TextField({
  label,
  value,
  onChangeText,
  error,
  secureTextEntry = false,
  autoComplete = "off",
  keyboardType = "default",
  placeholder,
  hint,
  textContentType,
  onSubmitEditing,
  returnKeyType,
}: TextFieldProps) {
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
        onSubmitEditing={onSubmitEditing}
        placeholder={placeholder}
        returnKeyType={returnKeyType}
        secureTextEntry={secureTextEntry}
        textContentType={textContentType}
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
