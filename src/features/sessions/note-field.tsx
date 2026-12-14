import { TextField } from "../../components/text-field";
import { limitNoteInput, noteLengthCounter } from "./model/draft-session";

/**
 * Props for {@link NoteField}.
 */
export type NoteFieldProps = {
  /** Visible label and accessibility name. */
  readonly label: string;
  /** Current note text. */
  readonly value: string;
  /** Called with the new text, already cut to the input cap. */
  readonly onChangeText: (value: string) => void;
  /** Shown under the field when present. */
  readonly error?: string | undefined;
};

/**
 * Multiline note field with a character counter, such as "12/4000". The
 * counter turns red past the limit. Input past the cap is cut off.
 */
export function NoteField({
  label,
  value,
  onChangeText,
  error,
}: NoteFieldProps) {
  const counter = noteLengthCounter(value);
  return (
    <TextField
      autoCapitalize="sentences"
      autoCorrect
      error={error}
      hint={counter.text}
      hintTone={counter.overLimit ? "danger" : "muted"}
      hintVisible
      label={label}
      multiline
      onChangeText={(next) => {
        onChangeText(limitNoteInput(next));
      }}
      value={value}
    />
  );
}
