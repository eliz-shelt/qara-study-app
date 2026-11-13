import { Fragment, useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

import { Button } from "../../components/button";
import type { ReaderPassage } from "../sessions/model/session-reader";
import type { SessionReactions } from "./api";
import { AnchoredPassage } from "./anchored-passage";
import { QuestionThread } from "./question-thread";
import { CommentThread } from "./reply-thread";
import type { ThreadActions } from "./reply-thread";
import { SpanComposer } from "./span-composer";
import type { SpanDraft } from "./span-composer";
import { COMMENT_MESSAGES, placeComments } from "./model/session-comments";
import type {
  PostCommentResult,
  ReaderComment,
  SessionComment,
} from "./model/session-comments";
import {
  mergeUnanchoredPosts,
  placeQuestions,
  QUESTION_MESSAGES,
} from "./model/session-questions";
import type {
  QuestionWriteResult,
  ReaderQuestion,
  SessionQuestion,
} from "./model/session-questions";
import { nestReplies } from "./model/session-replies";
import type { SessionReply } from "./model/session-replies";
import {
  anchorFromTapSelection,
  anchorText,
  selectTappedWord,
} from "./model/text-anchor";
import type { TapSelection, TextAnchor, WordToken } from "./model/text-anchor";
import type { VoiceRecording } from "./model/voice-memo";
import {
  countsForVerse,
  ownReactionType,
  planReactionWrites,
  REACTION_MESSAGES,
  reactionTargets,
  toggleVerseSelection,
} from "./model/verse-reactions";
import type {
  ReactionType,
  ReactionWriteResult,
  VerseReactionWrite,
} from "./model/verse-reactions";
import { VerseReactions } from "./verse-reactions";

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
  questions,
  memberIds,
  membersMessage,
  replies,
  actions,
  commentsStatus,
  onRetryComments,
  isPosting,
  isPublishing,
  onPostComment,
  onPostQuestion,
  onMakePublic,
  canRemove,
  onRemovePassage,
  reactions,
  reactionsStatus,
  onRetryReactions,
  isSavingReactions,
  onSaveReactions,
}: {
  /** Passages in leader order. */
  readonly passages: readonly ReaderPassage[];
  /** Comments the caller can read. Ignored until `commentsStatus` is ready. */
  readonly comments: readonly SessionComment[];
  /** Questions the caller can read. Ignored until `commentsStatus` is ready. */
  readonly questions: readonly SessionQuestion[];
  /**
   * Current member ids, used to keep the active private list to askers who
   * are still members. Null while that list is loading.
   */
  readonly memberIds: readonly string[] | null;
  /** Shown when the member list could not be loaded. */
  readonly membersMessage: string | null;
  /** Replies on those comments and questions. Ignored until `commentsStatus` is ready. */
  readonly replies: readonly SessionReply[];
  /** Reply and delete actions. */
  readonly actions: ThreadActions;
  /** Loading, error, or ready. */
  readonly commentsStatus: CommentListStatus;
  /** Loads the comments again. */
  readonly onRetryComments: () => Promise<unknown>;
  /** True while a post is in flight. */
  readonly isPosting: boolean;
  /** True while a private question is being made public. */
  readonly isPublishing: boolean;
  /** Saves a comment on the finished span. */
  readonly onPostComment: (
    anchor: TextAnchor,
    body: string,
    recording: VoiceRecording | null,
  ) => Promise<PostCommentResult>;
  /** Saves a question on the finished span. */
  readonly onPostQuestion: (
    anchor: TextAnchor,
    body: string,
    isPublic: boolean,
    recording: VoiceRecording | null,
  ) => Promise<PostCommentResult>;
  /** Makes one private question public. */
  readonly onMakePublic: (postId: string) => Promise<QuestionWriteResult>;
  /** True when a leader may remove a passage. */
  readonly canRemove: boolean;
  /** Removes one passage. */
  readonly onRemovePassage: (passageId: string) => void;
  /** Counts and the caller's own reactions. Ignored until `reactionsStatus` is ready. */
  readonly reactions: SessionReactions;
  /** Loading, error, or ready. */
  readonly reactionsStatus: CommentListStatus;
  /** Loads reactions again. */
  readonly onRetryReactions: () => Promise<unknown>;
  /** True while a reaction save is in flight. */
  readonly isSavingReactions: boolean;
  /** Saves the planned writes. */
  readonly onSaveReactions: (
    writes: readonly VerseReactionWrite[],
  ) => Promise<ReactionWriteResult>;
}) {
  const [selection, setSelection] = useState<TapSelection | null>(null);
  const [selectedVerses, setSelectedVerses] = useState<readonly number[]>([]);
  const [retryMessage, setRetryMessage] = useState<string | null>(null);
  const [reactionMessage, setReactionMessage] = useState<string | null>(null);
  const ready = commentsStatus === "ready";
  const placed = placeComments(passages, ready ? comments : []);
  const placedQuestions = placeQuestions(
    passages,
    ready ? questions : [],
    memberIds,
    actions.viewerId,
  );
  const threads = nestReplies(ready ? replies : []);
  const composer = composerState(passages, selection);
  const composerPassageId = composerPassage(
    passages,
    composer?.verseRef ?? null,
  );
  const unanchored = mergeUnanchoredPosts(
    placed.unanchored,
    placedQuestions.unanchored,
  );

  /** Adds the tapped word to the span. */
  function onTapWord(token: WordToken): void {
    setSelection((current) => selectTappedWord(current, token));
  }

  /** Posts the selected words, then clears them. */
  function onPostSelection(draft: SpanDraft): Promise<PostCommentResult> {
    if (selection === null) {
      return Promise.resolve({
        ok: false,
        message:
          draft.kind === "question"
            ? QUESTION_MESSAGES.couldNotPost
            : COMMENT_MESSAGES.couldNotPost,
      });
    }
    const anchor = anchorFromTapSelection(selection);
    const posted =
      draft.kind === "question"
        ? onPostQuestion(anchor, draft.body, draft.isPublic, draft.recording)
        : onPostComment(anchor, draft.body, draft.recording);
    return posted.then((result) => {
      if (result.ok) {
        setSelection(null);
      }
      return result;
    });
  }

  /** Loads reactions again and shows a message when that request itself fails. */
  function onRetryReactionsPress(): void {
    setReactionMessage(null);
    onRetryReactions().catch((error: unknown) => {
      setReactionMessage(
        error instanceof Error ? error.message : REACTION_MESSAGES.couldNotLoad,
      );
    });
  }

  /**
   * Sets or clears the chosen type. A verse in a multi-verse selection
   * changes every selected verse.
   */
  function onChooseReaction(verseRef: number, type: ReactionType): void {
    const targets = reactionTargets(selectedVerses, verseRef);
    const writes = planReactionWrites(
      targets,
      reactionsStatus === "ready" ? reactions.own : [],
      type,
    );
    setReactionMessage(null);
    onSaveReactions(writes)
      .then((result) => {
        if (!result.ok) {
          setReactionMessage(result.message);
          return;
        }
        if (targets.length > 1) {
          setSelectedVerses([]);
        }
      })
      .catch(() => {
        setReactionMessage(REACTION_MESSAGES.couldNotSave);
      });
  }

  /** Draws the reaction controls under one verse. */
  function renderReactions(verseRef: number): ReactNode {
    if (reactionsStatus !== "ready") {
      return null;
    }
    return (
      <VerseReactions
        disabled={isSavingReactions}
        onChoose={(type) => {
          onChooseReaction(verseRef, type);
        }}
        onToggleSelect={() => {
          setSelectedVerses((current) =>
            toggleVerseSelection(current, verseRef),
          );
        }}
        ownType={ownReactionType(verseRef, reactions.own)}
        selected={selectedVerses.includes(verseRef)}
        totals={countsForVerse(verseRef, reactions.counts)}
      />
    );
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
      <SpanComposer
        isPosting={isPosting}
        mayRecord={actions.mayRecord}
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

  /**
   * Draws one question. A phrase is shown when the question is not already
   * under the verse it refers to.
   */
  function renderQuestion(question: ReaderQuestion, phrase: string): ReactNode {
    return (
      <QuestionThread
        actions={actions}
        isPublishing={isPublishing}
        onMakePublic={onMakePublic}
        phrase={phrase}
        question={question}
        replies={threads.get(question.id) ?? []}
      />
    );
  }

  return (
    <View className="gap-md">
      <Text className="text-caption text-muted">
        {COMMENT_MESSAGES.selectHint}
      </Text>
      <Text className="text-caption text-muted">
        {REACTION_MESSAGES.selectHint}
      </Text>
      {reactionsStatus === "loading" ? (
        <Text className="text-body text-muted">
          {REACTION_MESSAGES.loading}
        </Text>
      ) : null}
      {reactionsStatus === "error" ? (
        <View className="gap-sm">
          <Text
            accessibilityLiveRegion="polite"
            className="text-body text-foreground"
          >
            {reactionMessage ?? REACTION_MESSAGES.couldNotLoad}
          </Text>
          <Button label="Try again" onPress={onRetryReactionsPress} />
        </View>
      ) : null}
      {reactionMessage && reactionsStatus === "ready" ? (
        <Text
          accessibilityLiveRegion="polite"
          className="text-body text-foreground"
        >
          {reactionMessage}
        </Text>
      ) : null}
      {selectedVerses.length > 1 ? (
        <Text className="text-caption text-muted">
          {REACTION_MESSAGES.multiVerse}
        </Text>
      ) : null}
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
            questions={placedQuestions.publicAnchored}
            renderComment={renderComment}
            renderQuestion={(question) => renderQuestion(question, "")}
            renderReactions={renderReactions}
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
      {membersMessage || placedQuestions.activePrivate.length > 0 ? (
        <View className="gap-sm">
          <Text className="text-body text-foreground">
            {QUESTION_MESSAGES.activePrivate}
          </Text>
          {membersMessage ? (
            <Text
              accessibilityLiveRegion="polite"
              className="text-body text-foreground"
            >
              {membersMessage}
            </Text>
          ) : null}
          {placedQuestions.activePrivate.map((question) => (
            <Fragment key={question.id}>
              {renderQuestion(
                question,
                phraseForAnchor(passages, question.anchor),
              )}
            </Fragment>
          ))}
        </View>
      ) : null}
      {unanchored.length > 0 ? (
        <View className="gap-sm">
          <Text className="text-body text-foreground">
            {COMMENT_MESSAGES.unanchored}
          </Text>
          {unanchored.map((post) =>
            post.kind === "comment" ? (
              <Fragment key={`comment-${post.comment.id}`}>
                {renderComment(post.comment)}
              </Fragment>
            ) : (
              <Fragment key={`question-${post.question.id}`}>
                {renderQuestion(
                  post.question,
                  phraseForAnchor(passages, post.question.anchor),
                )}
              </Fragment>
            ),
          )}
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
 * The words an anchor covers, as one line. Empty when a verse is not displayed.
 *
 * @param passages - Passages on the screen.
 * @param anchor - The question's span.
 * @returns The selected words, or an empty string when the verses are gone.
 */
function phraseForAnchor(
  passages: readonly ReaderPassage[],
  anchor: TextAnchor,
): string {
  const verses = passages.flatMap((passage) =>
    passage.verses.map((verse) => ({
      ref: verse.verseRef,
      text: verse.text,
    })),
  );
  try {
    return anchorText(verses, anchor).replaceAll("\n", " ");
  } catch (error) {
    if (error instanceof RangeError) {
      return "";
    }
    throw error;
  }
}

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
  return { verseRef: anchor.endRef, phrase: phraseForAnchor(passages, anchor) };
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
