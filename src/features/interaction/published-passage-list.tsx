import { Fragment, useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

import { Button } from "../../components/button";
import type { ReaderPassage } from "../sessions/model/session-reader";
import { AnchoredPassage } from "./anchored-passage";
import { CommentComposer } from "./comment-composer";
import { CommentThread } from "./reply-thread";
import type { ThreadActions } from "./reply-thread";
import { COMMENT_MESSAGES, placeComments } from "./model/session-comments";
import type {
  PostCommentResult,
  ReaderComment,
  SessionComment,
} from "./model/session-comments";
import { nestReplies } from "./model/session-replies";
import type { SessionReply } from "./model/session-replies";
import {
  anchorFromTapSelection,
  anchorText,
  selectTappedWord,
} from "./model/text-anchor";
import type { TapSelection, TextAnchor, WordToken } from "./model/text-anchor";

/**
 * Whether the comment list has arrived.
 */
export type CommentListStatus = "loading" | "error" | "ready";

/**
 * Published passages with word taps, comments on their spans, and an Unanchored list.
 */
export function PublishedPassageList({
  passages,
  comments,
  replies,
  actions,
  commentsStatus,
  onRetryComments,
  isPosting,
  onPost,
  canRemove,
  onRemovePassage,
}: {
  /** Passages in leader order. */
  readonly passages: readonly ReaderPassage[];
  /** Comments the caller can read. Ignored until `commentsStatus` is ready. */
  readonly comments: readonly SessionComment[];
  /** Replies on those comments. Ignored until `commentsStatus` is ready. */
  readonly replies: readonly SessionReply[];
  /** Reply and delete actions. */
  readonly actions: ThreadActions;
  /** Loading, error, or ready. */
  readonly commentsStatus: CommentListStatus;
  /** Loads the comments again. */
  readonly onRetryComments: () => Promise<unknown>;
  /** True while a post is in flight. */
  readonly isPosting: boolean;
  /** Saves a comment on the finished span. */
  readonly onPost: (
    anchor: TextAnchor,
    body: string,
  ) => Promise<PostCommentResult>;
  /** True when a leader may remove a passage. */
  readonly canRemove: boolean;
  /** Removes one passage. */
  readonly onRemovePassage: (passageId: string) => void;
}) {
  const [selection, setSelection] = useState<TapSelection | null>(null);
  const [retryMessage, setRetryMessage] = useState<string | null>(null);
  const placed = placeComments(
    passages,
    commentsStatus === "ready" ? comments : [],
  );
  const threads = nestReplies(commentsStatus === "ready" ? replies : []);
  const composer = composerState(passages, selection);
  const composerPassageId = composerPassage(
    passages,
    composer?.verseRef ?? null,
  );

  /** Adds the tapped word to the span. */
  function onTapWord(token: WordToken): void {
    setSelection((current) => selectTappedWord(current, token));
  }

  /** Posts the selected words, then clears them. */
  function onPostSelection(body: string): Promise<PostCommentResult> {
    if (selection === null) {
      return Promise.resolve({
        ok: false,
        message: COMMENT_MESSAGES.couldNotPost,
      });
    }
    const anchor = anchorFromTapSelection(selection);
    return onPost(anchor, body).then((result) => {
      if (result.ok) {
        setSelection(null);
      }
      return result;
    });
  }

  /** Loads comments again and shows a message when that request itself fails. */
  function onRetry(): void {
    setRetryMessage(null);
    onRetryComments().catch((error: unknown) => {
      setRetryMessage(
        error instanceof Error ? error.message : COMMENT_MESSAGES.couldNotLoad,
      );
    });
  }

  const composerNode: ReactNode =
    composer === null ? null : (
      <CommentComposer
        isPosting={isPosting}
        onPost={onPostSelection}
        phrase={composer.phrase}
      />
    );

  /** Draws one comment and the replies that stay on its span. */
  function renderComment(comment: ReaderComment): ReactNode {
    return (
      <CommentThread
        actions={actions}
        comment={comment}
        replies={threads.get(comment.id) ?? []}
      />
    );
  }

  return (
    <View className="gap-md">
      <Text className="text-caption text-muted">
        {COMMENT_MESSAGES.selectHint}
      </Text>
      {commentsStatus === "loading" ? (
        <Text className="text-body text-muted">{COMMENT_MESSAGES.loading}</Text>
      ) : null}
      {commentsStatus === "error" ? (
        <View className="gap-sm">
          <Text
            accessibilityLiveRegion="polite"
            className="text-body text-foreground"
          >
            {retryMessage ?? COMMENT_MESSAGES.couldNotLoad}
          </Text>
          <Button label="Try again" onPress={onRetry} />
        </View>
      ) : null}
      {passages.map((passage) => (
        <View className="gap-sm" key={passage.id}>
          <AnchoredPassage
            comments={placed.anchored}
            composer={passage.id === composerPassageId ? composerNode : null}
            composerVerseRef={
              passage.id === composerPassageId
                ? (composer?.verseRef ?? null)
                : null
            }
            onTapWord={onTapWord}
            passage={passage}
            renderComment={renderComment}
            selection={selection}
          />
          {canRemove ? (
            <RemovePassageButton
              onPress={() => {
                onRemovePassage(passage.id);
              }}
            />
          ) : null}
        </View>
      ))}
      {placed.unanchored.length > 0 ? (
        <View className="gap-sm">
          <Text className="text-body text-foreground">
            {COMMENT_MESSAGES.unanchored}
          </Text>
          {placed.unanchored.map((comment) => (
            <Fragment key={comment.id}>{renderComment(comment)}</Fragment>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/**
 * Removes one passage from a published session.
 *
 * @param props - The press handler.
 * @param props.onPress - Deletes the passage.
 */
function RemovePassageButton({ onPress }: { readonly onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      <Text className="text-body text-accent">Remove passage</Text>
    </Pressable>
  );
}

/**
 * The finished span the composer is attached to.
 */
type ComposerState = {
  /** Last verse of the span, in reading order. */
  readonly verseRef: number;
  /** Selected words, as one line. */
  readonly phrase: string;
};

/**
 * The composer target for the current selection, including a single word.
 *
 * @param passages - Passages on the screen, used to read the selected words.
 * @param selection - The words tapped so far.
 * @returns The end verse of the span and its text, or null when nothing is selected.
 */
function composerState(
  passages: readonly ReaderPassage[],
  selection: TapSelection | null,
): ComposerState | null {
  if (selection === null) {
    return null;
  }
  const anchor = anchorFromTapSelection(selection);
  const verses = passages.flatMap((passage) =>
    passage.verses.map((verse) => ({
      ref: verse.verseRef,
      text: verse.text,
    })),
  );
  let phrase = "";
  try {
    phrase = anchorText(verses, anchor).replaceAll("\n", " ");
  } catch (error) {
    if (!(error instanceof RangeError)) {
      throw error;
    }
  }
  return { verseRef: anchor.endRef, phrase };
}

/**
 * The first passage that renders the verse the composer follows.
 *
 * @param passages - Passages in leader order.
 * @param verseRef - End verse of the selection, or null.
 * @returns That passage's id, or null.
 */
function composerPassage(
  passages: readonly ReaderPassage[],
  verseRef: number | null,
): string | null {
  if (verseRef === null) {
    return null;
  }
  return (
    passages.find((passage) =>
      passage.verses.some((verse) => verse.verseRef === verseRef),
    )?.id ?? null
  );
}
