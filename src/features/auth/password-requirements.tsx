import { Text, View } from "react-native";

import { passwordChecks } from "./model/password";

/**
 * Props for the password requirement list.
 */
export type PasswordRequirementsProps = {
  /** Password the rules are checked against. */
  readonly password: string;
};

/**
 * Password rules under the field. Unmet rules stay quiet until the person types.
 */
export function PasswordRequirements({ password }: PasswordRequirementsProps) {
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
