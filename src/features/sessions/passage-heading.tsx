import { Text } from "react-native";

/**
 * Props for the citation shown above a passage.
 */
export type PassageHeadingProps = {
  /** Citation for the whole passage, such as John 1:1–5. */
  readonly label: string;
};

/**
 * The passage citation. It is larger than the verse and centered.
 *
 * @param props - The citation.
 * @param props.label - Book and verse range.
 */
export function PassageHeading({ label }: PassageHeadingProps) {
  return (
    <Text
      accessibilityRole="header"
      className="text-center text-display text-foreground"
    >
      {label}
    </Text>
  );
}
