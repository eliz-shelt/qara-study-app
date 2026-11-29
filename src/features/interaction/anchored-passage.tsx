import { Pressable, Text, View } from "react-native";

import { decodeVerseRef } from "../../lib/bible";
import { PassageHeading } from "../sessions/passage-heading";
import { superscriptVerseNumber } from "../sessions/model/session-reader";
import type {
  ReaderPassage,
  ReaderVerse,
} from "../sessions/model/session-reader";
/**
 * One passage. Each verse is one control. Choosing it opens that verse's responses.
 */
export function AnchoredPassage({
  passage,
  selectedVerseRef,
  interactive,
  onSelectVerse,
}: {
  /** Passage text, in reading order. */
  readonly passage: ReaderPassage;
  /** The verse whose panel is open, or null. */
  readonly selectedVerseRef: number | null;
  /** False while the reading tools are hidden. */
  readonly interactive: boolean;
  /** Opens or closes the panel for one verse. */
  readonly onSelectVerse: (verseRef: number) => void;
}) {
  return (
    <View className="gap-lg">
      <PassageHeading label={passage.label} />
      {passage.verses.map((verse, index) => {
        const parts = decodeVerseRef(verse.verseRef);
        const showChapter = chapterChanged(
          passage.verses,
          index,
          parts.chapter,
        );
        const selected = verse.verseRef === selectedVerseRef;
        const reading = (
          <Text className="text-passage text-foreground">
            {showChapter ? `${parts.chapter} ` : null}
            {superscriptVerseNumber(parts.verse)} {verse.text}
          </Text>
        );
        return (
          <View key={verse.verseRef}>
            {interactive ? (
              <Pressable
                accessibilityLabel={verse.citation}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                className={
                  selected ? "rounded-sm border border-accent py-sm" : "py-sm"
                }
                onPress={() => {
                  onSelectVerse(verse.verseRef);
                }}
              >
                {reading}
              </Pressable>
            ) : (
              reading
            )}
          </View>
        );
      })}
      {passage.footnotes.map((footnote) => (
        <Text className="text-body text-foreground" key={footnote.verseRef}>
          {footnote.body}
        </Text>
      ))}
    </View>
  );
}

/**
 * True when this verse starts a chapter after the previous verse.
 *
 * @param verses - Verses in the passage, in canonical order.
 * @param index - Index of the verse being rendered.
 * @param chapter - Chapter of that verse.
 * @returns Whether to show the chapter number.
 */
function chapterChanged(
  verses: readonly ReaderVerse[],
  index: number,
  chapter: number,
): boolean {
  const previous = verses[index - 1];
  if (!previous) {
    return false;
  }
  return decodeVerseRef(previous.verseRef).chapter !== chapter;
}
