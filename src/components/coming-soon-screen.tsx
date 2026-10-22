import { Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

/**
 * Props for a placeholder route screen.
 */
export type ComingSoonScreenProps = {
  /** Screen heading. */
  readonly title: string;
  /** Primary status line. Defaults to "Coming soon." */
  readonly message?: string;
  /** Optional extra context such as a route param. */
  readonly detail?: string;
};

/**
 * Empty-route placeholder used until a later step fills the screen.
 */
export function ComingSoonScreen({
  title,
  message = "Coming soon.",
  detail,
}: ComingSoonScreenProps) {
  return (
    <SafeAreaView className="flex-1 items-center justify-center bg-background px-lg">
      <Text className="text-display text-foreground text-center">{title}</Text>
      <Text className="text-body text-muted mt-sm text-center">{message}</Text>
      {detail ? (
        <Text className="text-body text-muted mt-sm text-center">{detail}</Text>
      ) : null}
    </SafeAreaView>
  );
}
