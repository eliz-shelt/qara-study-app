import { Pressable, Text } from "react-native";

/**
 * Props for the shared text button.
 */
export type ButtonProps = {
  readonly label: string;
  readonly onPress: () => void;
};

/**
 * Primary text button styled with theme tokens.
 */
export function Button({ label, onPress }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      className="bg-accent px-md py-sm rounded-md"
      onPress={onPress}
    >
      <Text className="text-body text-accent-foreground">{label}</Text>
    </Pressable>
  );
}
