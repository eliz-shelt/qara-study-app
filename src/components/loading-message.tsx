import { Text, View } from "react-native";

/**
 * Type size of the loading sentence. The spinner matches that size.
 */
export type LoadingMessageTone = "body" | "caption" | "display";

const TEXT_CLASS: Record<LoadingMessageTone, string> = {
  body: "text-body text-muted",
  caption: "text-caption text-muted",
  display: "text-display text-foreground",
};

const SPINNER_CLASS: Record<LoadingMessageTone, string> = {
  body: "h-md w-md",
  caption: "h-md w-md",
  display: "h-xl w-xl",
};

/**
 * A loading sentence with a spinner beside it.
 *
 * @param props - The sentence and its type size.
 * @param props.message - Words the person reads, such as "Loading session…".
 * @param props.tone - Body, caption, or the full-screen display word. Defaults to body.
 */
export function LoadingMessage({
  message,
  tone = "body",
}: {
  readonly message: string;
  readonly tone?: LoadingMessageTone;
}) {
  return (
    <View className="flex-row items-center gap-sm">
      <View
        accessibilityElementsHidden
        className={`${SPINNER_CLASS[tone]} shrink-0 animate-spin rounded-full border-2 border-line border-t-background`}
        importantForAccessibility="no-hide-descendants"
      />
      <Text className={TEXT_CLASS[tone]}>{message}</Text>
    </View>
  );
}
