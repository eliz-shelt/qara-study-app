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
  /**
   * Extra description for the accessibility tree.
   * Shown under the field when `hintVisible` is true.
   */
  readonly hint?: string;
  /** Draws `hint` under the field. Defaults to false, so existing hints stay quiet. */
  readonly hintVisible?: boolean;
  /** Color of the visible hint. `danger` marks a value past its limit. Defaults to muted. */
  readonly hintTone?: "muted" | "danger";
  /** iOS autofill content type. */
  readonly textContentType?:
    "emailAddress" | "password" | "newPassword" | "username" | "none";
  /** Called when the keyboard submit key is pressed. */
  readonly onSubmitEditing?: () => void;
  /** Label for the keyboard submit key. */
  readonly returnKeyType?: "done" | "next" | "go";
  /** Shows more than one line when true. */
  readonly multiline?: boolean;
  /** Platform capitalization. Defaults to none so emails and passwords stay as typed. */
  readonly autoCapitalize?: "none" | "sentences" | "words" | "characters";
  /** Spelling suggestions. Defaults to off so account fields stay as typed. */
  readonly autoCorrect?: boolean;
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
  hintVisible = false,
  hintTone = "muted",
  textContentType,
  onSubmitEditing,
  returnKeyType,
  multiline = false,
  autoCapitalize = "none",
  autoCorrect = false,
}: TextFieldProps) {
  return (
    <View className="gap-xs">
      <Text className="text-body text-foreground">{label}</Text>
      <TextInput
        accessibilityHint={hint}
        accessibilityLabel={label}
        autoCapitalize={autoCapitalize}
        autoComplete={autoComplete}
        autoCorrect={autoCorrect}
        className="rounded-md border border-line px-md py-sm text-body text-foreground placeholder:text-muted"
        keyboardType={keyboardType}
        multiline={multiline}
        numberOfLines={multiline ? 4 : 1}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmitEditing}
        placeholder={placeholder}
        returnKeyType={multiline ? undefined : returnKeyType}
        secureTextEntry={secureTextEntry}
        textAlignVertical={multiline ? "top" : undefined}
        textContentType={textContentType}
        value={value}
      />
      {hintVisible && hint ? (
        <Text
          className={`text-caption ${hintTone === "danger" ? "text-danger" : "text-muted"}`}
        >
          {hint}
        </Text>
      ) : null}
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
