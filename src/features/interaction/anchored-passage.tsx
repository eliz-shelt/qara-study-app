import type { ReactNode } from "react";
import { Text, View } from "react-native";

import { decodeVerseRef } from "../../lib/bible";
import { superscriptVerseNumber } from "../sessions/model/session-reader";
import type {
  ReaderPassage,
  ReaderVerse,
} from "../sessions/model/session-reader";
import { commentsEndingAt, isWordHighlighted } from "./model/session-comments";
import type { ReaderComment } from "./model/session-comments";
import { tokenizeVerse } from "./model/text-anchor";
import type { TapSelection, WordToken } from "./model/text-anchor";

/**
 * One passage whose words can be tapped and whose comments sit on their spans.
 */
export function AnchoredPassage({
  passage,
  comments,
  selection,
  onTapWord,
  composerVerseRef,
  composer,
}: {
  /** Passage text, in reading order. */
  readonly passage: ReaderPassage;
  /** Anchored comments for the whole session. */
  readonly comments: readonly ReaderComment[];
  /** The span being chosen, or null. */
  readonly selection: TapSelection | null;
  /** Records a tap on one word. */
  readonly onTapWord: (token: WordToken) => void;
  /** Verse the composer follows, or null when no span is finished. */
  readonly composerVerseRef: number | null;
  /** The comment field, rendered after `composerVerseRef`. */
  readonly composer: ReactNode;
}) {
  return (
    <View className="gap-sm">
      <Text className="text-body text-foreground">{passage.label}</Text>
      {passage.verses.map((verse, index) => {
        const parts = decodeVerseRef(verse.verseRef);
        const showChapter = chapterChanged(
          passage.verses,
          index,
          parts.chapter,
        );
        const verseComments = commentsEndingAt(comments, verse.verseRef);
        return (
          <View className="gap-xs" key={verse.verseRef}>
            <Text accessible={false} className="text-body text-foreground">
              {showChapter ? `${parts.chapter} ` : null}
              {superscriptVerseNumber(parts.verse)}{" "}
              {verseWords(verse, selection, comments, onTapWord)}
            </Text>
            {verseComments.map((comment) => (
              <CommentCard comment={comment} key={comment.id} />
            ))}
            {verse.verseRef === composerVerseRef ? composer : null}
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
 * A comment and the name of the person who wrote it.
 *
 * @param props - The comment to show.
 * @param props.comment - Author label and body.
 */
export function CommentCard({ comment }: { readonly comment: ReaderComment }) {
  return (
    <View className="gap-xs rounded-md border border-line px-md py-sm">
      <Text className="text-caption text-muted">{comment.authorLabel}</Text>
      <Text className="text-body text-foreground">{comment.body}</Text>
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

/**
 * The pressable words of one verse, with spaces and line breaks kept.
 *
 * @param verse - Verse text. Offsets index this plain text, not the verse number.
 * @param selection - The span being chosen.
 * @param comments - Anchored comments that may highlight a word.
 * @param onTapWord - Called with the tapped word.
 * @returns Inline text nodes.
 */
function verseWords(
  verse: ReaderVerse,
  selection: TapSelection | null,
  comments: readonly ReaderComment[],
  onTapWord: (token: WordToken) => void,
): ReactNode[] {
  const tokens = tokenizeVerse({ ref: verse.verseRef, text: verse.text });
  const nodes: ReactNode[] = [];
  let cursor = 0;
  for (const token of tokens) {
    if (token.start > cursor) {
      nodes.push(
        <Text key={`gap-${verse.verseRef}-${String(cursor)}`}>
          {verse.text.slice(cursor, token.start)}
        </Text>,
      );
    }
    const highlighted = isWordHighlighted(token, selection, comments);
    nodes.push(
      <Text
        accessibilityLabel={token.text}
        accessibilityRole="button"
        accessibilityState={{ selected: highlighted }}
        className={
          highlighted ? "bg-accent text-accent-foreground" : "text-foreground"
        }
        key={`word-${verse.verseRef}-${String(token.start)}`}
        onPress={() => {
          onTapWord(token);
        }}
      >
        {token.text}
      </Text>,
    );
    cursor = token.end;
  }
  if (cursor < verse.text.length) {
    nodes.push(
      <Text key={`tail-${verse.verseRef}`}>{verse.text.slice(cursor)}</Text>,
    );
  }
  return nodes;
}
