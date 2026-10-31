import { useMemo, useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import type { TextInputSelectionChangeEvent } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../src/components/button";
import {
  anchorFromJoinedRange,
  anchorFromTapSelection,
  anchorText,
  isTokenInAnchor,
  joinVerses,
  selectTappedWord,
  tokenizeVerse,
} from "../src/features/interaction/model/text-anchor";
import type {
  TapSelection,
  TextAnchor,
  VerseText,
} from "../src/features/interaction/model/text-anchor";

/** John 1:1–5, World English Bible (public domain). */
const SPIKE_VERSES: readonly VerseText[] = [
  {
    ref: 43001001,
    text: "In the beginning was the Word, and the Word was with God, and the Word was God.",
  },
  { ref: 43001002, text: "The same was in the beginning with God." },
  {
    ref: 43001003,
    text: "All things were made through him. Without him, nothing was made that has been made.",
  },
  {
    ref: 43001004,
    text: "In him was life, and the life was the light of men.",
  },
  {
    ref: 43001005,
    text: "The light shines in the darkness, and the darkness hasn’t overcome it.",
  },
];

/**
 * Spike for `fixes.md` step 28 at `/spike-text-anchors`. Compares three ways
 * to select a span of verse text and prints the resulting anchor.
 */
export default function SpikeTextAnchorsScreen() {
  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView contentContainerClassName="items-center px-lg py-lg">
        <View className="w-full max-w-xl gap-xl">
          <Text className="text-display text-foreground">
            Text anchor spike
          </Text>
          <TapWordsPanel />
          <NativeLongPressPanel />
          <ReadOnlyFieldPanel />
          <Text className="text-caption text-muted">
            World English Bible, public domain.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/**
 * Option A: tap a start word, then an end word.
 */
function TapWordsPanel() {
  const [selection, setSelection] = useState<TapSelection | null>(null);
  const anchor = selection ? anchorFromTapSelection(selection) : null;

  return (
    <View className="gap-sm">
      <Text className="text-body text-foreground">A. Tap words</Text>
      <Text className="text-caption text-muted">
        {selection?.end === null
          ? "Now tap the end word."
          : "Tap a start word, then an end word."}
      </Text>
      {SPIKE_VERSES.map((verse) => (
        <Text key={verse.ref} className="text-body text-foreground">
          <Text className="text-caption text-muted">{verse.ref % 1000} </Text>
          {tokenizeVerse(verse).map((token) => (
            <Text key={token.start}>
              <Text
                accessibilityRole="button"
                className={
                  anchor && isTokenInAnchor(token, anchor)
                    ? "bg-accent text-accent-foreground"
                    : undefined
                }
                onPress={() => setSelection(selectTappedWord(selection, token))}
              >
                {token.text}
              </Text>{" "}
            </Text>
          ))}
        </Text>
      ))}
      <AnchorOutput anchor={selection?.end ? anchor : null} />
      <Button label="Clear" onPress={() => setSelection(null)} />
    </View>
  );
}

/**
 * Control: plain selectable text. Native exposes no selection event here.
 */
function NativeLongPressPanel() {
  return (
    <View className="gap-sm">
      <Text className="text-body text-foreground">B. Long-press (control)</Text>
      <Text className="text-caption text-muted">
        Long-press and select a phrase. If nothing below changes, the app cannot
        read the selection.
      </Text>
      <Text selectable className="text-body text-foreground">
        {SPIKE_VERSES[0].text}
      </Text>
      <Text className="text-caption text-muted">
        No selection event is available on Text.
      </Text>
    </View>
  );
}

/**
 * Option C: a read-only multiline field, whose selection events report offsets.
 */
function ReadOnlyFieldPanel() {
  const joinedText = useMemo(() => joinVerses(SPIKE_VERSES), []);
  const [anchor, setAnchor] = useState<TextAnchor | null>(null);
  const [error, setError] = useState<string | null>(null);

  /** Converts the field's selection range to an anchor. */
  function onSelectionChange({
    nativeEvent: { selection },
  }: TextInputSelectionChangeEvent): void {
    try {
      setAnchor(
        anchorFromJoinedRange(SPIKE_VERSES, selection.start, selection.end),
      );
      setError(null);
    } catch (selectionError) {
      setAnchor(null);
      setError(
        selectionError instanceof Error
          ? selectionError.message
          : "Could not read the selection.",
      );
    }
  }

  return (
    <View className="gap-sm">
      <Text className="text-body text-foreground">C. Read-only field</Text>
      <Text className="text-caption text-muted">
        Long-press or drag to select. Typing is ignored.
      </Text>
      <TextInput
        caretHidden
        multiline
        numberOfLines={12}
        className="text-body text-foreground border border-line rounded-md p-sm"
        onChangeText={() => undefined}
        onSelectionChange={onSelectionChange}
        scrollEnabled={false}
        showSoftInputOnFocus={false}
        value={joinedText}
      />
      {error ? (
        <Text className="text-body text-foreground">{error}</Text>
      ) : (
        <AnchorOutput anchor={anchor} />
      )}
    </View>
  );
}

/**
 * Props for {@link AnchorOutput}.
 */
type AnchorOutputProps = {
  /** The finished span, or null while nothing is selected. */
  readonly anchor: TextAnchor | null;
};

/**
 * Prints an anchor and the text its offsets point at.
 */
function AnchorOutput({ anchor }: AnchorOutputProps) {
  if (!anchor) {
    return <Text className="text-caption text-muted">No span selected.</Text>;
  }
  return (
    <View className="gap-xs">
      <Text selectable className="text-caption text-foreground">
        {JSON.stringify(anchor)}
      </Text>
      <Text className="text-caption text-muted">
        “{anchorText(SPIKE_VERSES, anchor)}”
      </Text>
    </View>
  );
}
