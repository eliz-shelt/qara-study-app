import { Fragment, type ReactNode } from "react";
import { Text, View } from "react-native";

import { decodeVerseRef } from "../../lib/bible";
import { superscriptVerseNumber } from "../sessions/model/session-reader";
import type {
  ReaderPassage,
  ReaderVerse,
} from "../sessions/model/session-reader";
import { isWordHighlighted } from "./model/session-comments";
import type { ReaderComment } from "./model/session-comments";
import { postsEndingAt } from "./model/session-questions";
import type { ReaderQuestion } from "./model/session-questions";
import { tokenizeVerse } from "./model/text-anchor";
import type { TapSelection, WordToken } from "./model/text-anchor";

/**
 * One passage whose words can be tapped and whose comments sit on their spans.
 */
export function AnchoredPassage({
  passage,
  comments,
  questions,
  selection,
  onTapWord,
  composerVerseRef,
  composer,
  renderComment,
  renderQuestion,
  renderReactions,
}: {
  /** Passage text, in reading order. */
  readonly passage: ReaderPassage;
  /** Anchored comments for the whole session. */
  readonly comments: readonly ReaderComment[];
  /** Anchored public questions for the whole session. */
  readonly questions: readonly ReaderQuestion[];
  /** The span being chosen, or null. */
  readonly selection: TapSelection | null;
  /** Records a tap on one word. */
  readonly onTapWord: (token: WordToken) => void;
  /** Verse the composer follows, or null when no span is finished. */
  readonly composerVerseRef: number | null;
  /** The comment field, rendered after `composerVerseRef`. */
  readonly composer: ReactNode;
  /** Draws one comment and the replies that stay on its span. */
  readonly renderComment: (comment: ReaderComment) => ReactNode;
  /** Draws one public question and the replies that stay on its span. */
  readonly renderQuestion: (question: ReaderQuestion) => ReactNode;
  /** Draws the reaction controls for one verse. */
  readonly renderReactions: (verseRef: number) => ReactNode;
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
        const versePosts = postsEndingAt(comments, questions, verse.verseRef);
        return (
          <View className="gap-xs" key={verse.verseRef}>
            <Text accessible={false} className="text-body text-foreground">
              {showChapter ? `${parts.chapter} ` : null}
              {superscriptVerseNumber(parts.verse)}{" "}
              {verseWords(verse, selection, comments, questions, onTapWord)}
            </Text>
            {renderReactions(verse.verseRef)}
            {versePosts.map((post) =>
              post.kind === "comment" ? (
                <Fragment key={`comment-${post.comment.id}`}>
                  {renderComment(post.comment)}
                </Fragment>
              ) : (
                <Fragment key={`question-${post.question.id}`}>
                  {renderQuestion(post.question)}
                </Fragment>
              ),
            )}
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
 * @param questions - Anchored public questions that may highlight a word.
 * @param onTapWord - Called with the tapped word.
 * @returns Inline text nodes.
 */
function verseWords(
  verse: ReaderVerse,
  selection: TapSelection | null,
  comments: readonly ReaderComment[],
  questions: readonly ReaderQuestion[],
  onTapWord: (token: WordToken) => void,
): ReactNode[] {
  const tokens = tokenizeVerse({ ref: verse.verseRef, text: verse.text });
  const highlights = [...comments, ...questions];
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
    const highlighted = isWordHighlighted(token, selection, highlights);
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
