import { Fragment, useState, type ReactNode } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import { Button } from "../../components/button";
import type {
  ReaderPassage,
  ReaderVerse,
} from "../sessions/model/session-reader";
import type { SessionReactions } from "./api";
import { AnchoredPassage } from "./anchored-passage";
import { InteractionPanel } from "./interaction-panel";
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
import { anchorText, wholeVerseAnchor } from "./model/text-anchor";
import type { TextAnchor } from "./model/text-anchor";
import type { VoiceRecording } from "./model/voice-memo";
import { planReactionWrites, REACTION_MESSAGES } from "./model/verse-reactions";
import type {
  ReactionType,
  ReactionWriteResult,
  VerseReactionWrite,
} from "./model/verse-reactions";

/**
 * Width at which the passage and the response panel sit side by side.
 * Below this, the panel is a sheet over the lower part of the screen.
 */
const SIDE_BY_SIDE_MIN_WIDTH = 768;

/**
 * Share of the screen the phone sheet uses.
 * A flex sibling is pushed off the bottom on Expo Go, so the sheet has a real height.
 */
const PANEL_SCREEN_FRACTION = 0.5;

/**
 * Whether the comment list has arrived.
 */
export type CommentListStatus = "loading" | "error" | "ready";

/**
 * Published passages. A verse opens a response panel. The full response list
 * stays closed until the reader asks for it.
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
  toolsVisible,
  interactionsOpen,
  header = null,
  preface,
  following,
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
  /** Saves a comment on the whole verse. */
  readonly onPostComment: (
    anchor: TextAnchor,
    body: string,
    recording: VoiceRecording | null,
  ) => Promise<PostCommentResult>;
  /** Saves a question on the whole verse. */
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
  /**
   * When false, the passage text stays and the response tools hide.
   */
  readonly toolsVisible: boolean;
  /** True when the full response list is open beside the passage. */
  readonly interactionsOpen: boolean;
  /** Back and the session title, kept with the passage when the panel is open. */
  readonly header?: ReactNode;
  /** Translation, draft, and meeting lines, kept above the passage. */
  readonly preface: ReactNode;
  /** Notice, discussion, and resources, kept below the passage. */
  readonly following: ReactNode;
}) {
  const { height, width } = useWindowDimensions();
  const [selectedVerseRef, setSelectedVerseRef] = useState<number | null>(null);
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
  const openVerse = findVerse(passages, selectedVerseRef);
  const showPanel = toolsVisible && (interactionsOpen || openVerse !== null);
  const sideBySide = showPanel && width >= SIDE_BY_SIDE_MIN_WIDTH;
  const panelHeight = Math.round(height * PANEL_SCREEN_FRACTION);
  const unanchored = mergeUnanchoredPosts(
    placed.unanchored,
    placedQuestions.unanchored,
  );

  /** Opens the panel for a verse, or closes it when that verse is already open. */
  function onSelectVerse(verseRef: number): void {
    setSelectedVerseRef((current) => (current === verseRef ? null : verseRef));
  }

  /** Closes the open verse. */
  function onCloseVerse(): void {
    setSelectedVerseRef(null);
  }

  /** Posts on the open verse. The anchor is that whole verse. */
  function onPostSelection(draft: SpanDraft): Promise<PostCommentResult> {
    if (openVerse === null) {
      return Promise.resolve({
        ok: false,
        message:
          draft.kind === "question"
            ? QUESTION_MESSAGES.couldNotPost
            : COMMENT_MESSAGES.couldNotPost,
      });
    }
    const anchor = wholeVerseAnchor({
      ref: openVerse.verseRef,
      text: openVerse.text,
    });
    const posted =
      draft.kind === "question"
        ? onPostQuestion(anchor, draft.body, draft.isPublic, draft.recording)
        : onPostComment(anchor, draft.body, draft.recording);
    return posted;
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

  /** Sets or clears the chosen type on the open verse. */
  function onChooseReaction(verseRef: number, type: ReactionType): void {
    const writes = planReactionWrites(
      [verseRef],
      reactionsStatus === "ready" ? reactions.own : [],
      type,
    );
    setReactionMessage(null);
    onSaveReactions(writes)
      .then((result) => {
        if (!result.ok) {
          setReactionMessage(result.message);
        }
      })
      .catch(() => {
        setReactionMessage(REACTION_MESSAGES.couldNotSave);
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

  /** Draws one comment, including the words it is attached to. */
  function renderComment(comment: ReaderComment, phrase: string): ReactNode {
    return (
      <CommentThread
        actions={actions}
        comment={comment}
        header={
          phrase.length > 0 ? (
            <Text className="text-caption text-muted">{phrase}</Text>
          ) : null
        }
        replies={threads.get(comment.id) ?? []}
      />
    );
  }

  /** Draws one question, including the words it is attached to. */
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

  const composerNode =
    openVerse === null ? null : (
      <SpanComposer
        isPosting={isPosting}
        mayRecord={actions.mayRecord}
        onPost={onPostSelection}
        phrase=""
      />
    );
  const loosePrivate = placedQuestions.activePrivate.filter(
    (question) => question.anchor.endRef !== selectedVerseRef,
  );

  return (
    <View
      className={`flex-1 ${sideBySide ? "flex-row" : ""}`}
      style={{ flex: 1 }}
    >
      <ScrollView
        className="flex-1"
        contentContainerStyle={
          showPanel && !sideBySide ? { paddingBottom: panelHeight } : undefined
        }
        keyboardShouldPersistTaps="handled"
        stickyHeaderIndices={header ? [0] : undefined}
        style={{ flex: 1 }}
      >
        {header ? <View className="bg-background">{header}</View> : null}
        <View className="w-full max-w-xl gap-xl self-center px-lg py-lg">
          {preface}
          {toolsVisible ? (
            <ToolAlerts
              commentsStatus={commentsStatus}
              onRetry={onRetry}
              onRetryReactions={onRetryReactionsPress}
              reactionMessage={reactionMessage}
              reactionsStatus={reactionsStatus}
              retryMessage={retryMessage}
            />
          ) : null}
          {passages.map((passage, index) => (
            <View
              className={
                index > 0 ? "gap-lg border-t border-line pt-lg" : "gap-lg"
              }
              key={passage.id}
            >
              <AnchoredPassage
                interactive={toolsVisible}
                onSelectVerse={onSelectVerse}
                passage={passage}
                selectedVerseRef={toolsVisible ? selectedVerseRef : null}
              />
              {toolsVisible && canRemove ? (
                <RemovePassageButton
                  onPress={() => {
                    onRemovePassage(passage.id);
                  }}
                />
              ) : null}
            </View>
          ))}
          {toolsVisible && !interactionsOpen && unanchored.length > 0 ? (
            <View className="gap-sm">
              <Text className="text-body text-foreground">
                {COMMENT_MESSAGES.unanchored}
              </Text>
              {unanchored.map((post) =>
                post.kind === "comment" ? (
                  <Fragment key={`comment-${post.comment.id}`}>
                    {renderComment(
                      post.comment,
                      attachedPhrase(passages, post.comment.anchor),
                    )}
                  </Fragment>
                ) : (
                  <Fragment key={`question-${post.question.id}`}>
                    {renderQuestion(
                      post.question,
                      attachedPhrase(passages, post.question.anchor),
                    )}
                  </Fragment>
                ),
              )}
            </View>
          ) : null}
          {toolsVisible &&
          !interactionsOpen &&
          (membersMessage || loosePrivate.length > 0) ? (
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
              {loosePrivate.map((question) => (
                <Fragment key={question.id}>
                  {renderQuestion(
                    question,
                    attachedPhrase(passages, question.anchor),
                  )}
                </Fragment>
              ))}
            </View>
          ) : null}
          {following}
        </View>
      </ScrollView>
      {showPanel ? (
        <View
          className={`border-line bg-background ${sideBySide ? "border-l" : "border-t"}`}
          style={
            sideBySide
              ? { flex: 1 }
              : {
                  position: "absolute",
                  left: 0,
                  right: 0,
                  bottom: 0,
                  height: panelHeight,
                }
          }
        >
          <ScrollView
            className="flex-1"
            keyboardShouldPersistTaps="handled"
            style={{ flex: 1 }}
          >
            <View className="w-full max-w-xl gap-lg px-lg py-lg">
              {membersMessage && interactionsOpen ? (
                <Text
                  accessibilityLiveRegion="polite"
                  className="text-body text-foreground"
                >
                  {membersMessage}
                </Text>
              ) : null}
              <InteractionPanel
                comments={placed.anchored}
                composer={composerNode}
                counts={reactions.counts}
                interactionsOpen={interactionsOpen}
                onChooseReaction={onChooseReaction}
                onClose={onCloseVerse}
                onSelectVerse={onSelectVerse}
                own={reactions.own}
                passages={passages}
                phraseFor={(anchor) => attachedPhrase(passages, anchor)}
                privateQuestions={placedQuestions.activePrivate}
                publicQuestions={placedQuestions.publicAnchored}
                reactionsDisabled={isSavingReactions}
                reactionsReady={reactionsStatus === "ready"}
                renderComment={renderComment}
                renderQuestion={renderQuestion}
                unanchored={interactionsOpen ? unanchored : []}
                verse={openVerse}
              />
            </View>
          </ScrollView>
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
    <Pressable
      accessibilityRole="button"
      className="self-start justify-center py-md"
      onPress={onPress}
    >
      <Text className="text-body text-accent">Remove passage</Text>
    </Pressable>
  );
}

/**
 * Load and save failures for reactions and the discussion.
 * These stay above the passage so a failure is visible before a verse is opened.
 */
function ToolAlerts({
  reactionsStatus,
  commentsStatus,
  reactionMessage,
  retryMessage,
  onRetryReactions,
  onRetry,
}: {
  readonly reactionsStatus: CommentListStatus;
  readonly commentsStatus: CommentListStatus;
  readonly reactionMessage: string | null;
  readonly retryMessage: string | null;
  readonly onRetryReactions: () => void;
  readonly onRetry: () => void;
}) {
  const show =
    reactionsStatus === "error" ||
    commentsStatus === "error" ||
    reactionMessage !== null ||
    reactionsStatus === "loading" ||
    commentsStatus === "loading";
  if (!show) {
    return null;
  }
  return (
    <View className="gap-md">
      {reactionsStatus === "loading" ? (
        <Text className="text-caption text-muted">
          {REACTION_MESSAGES.loading}
        </Text>
      ) : null}
      {commentsStatus === "loading" ? (
        <Text className="text-caption text-muted">
          {COMMENT_MESSAGES.loading}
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
          <Button label="Try again" onPress={onRetryReactions} />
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
    </View>
  );
}

/**
 * The verse the panel is open on.
 *
 * @param passages - Passages in leader order.
 * @param verseRef - The selected verse, or null.
 * @returns That verse, or null when none is selected.
 */
function findVerse(
  passages: readonly ReaderPassage[],
  verseRef: number | null,
): ReaderVerse | null {
  if (verseRef === null) {
    return null;
  }
  for (const passage of passages) {
    const verse = passage.verses.find((item) => item.verseRef === verseRef);
    if (verse) {
      return verse;
    }
  }
  return null;
}

/**
 * The words an anchor covers when they are only part of a verse.
 * A response on the whole verse leaves this empty, because the citation already names it.
 *
 * @param passages - Passages on the screen.
 * @param anchor - The span to read.
 * @returns The selected words, or an empty string for a whole verse or a missing verse.
 */
function attachedPhrase(
  passages: readonly ReaderPassage[],
  anchor: TextAnchor,
): string {
  const verse = findVerse(passages, anchor.endRef);
  const wholeVerse =
    verse !== null &&
    anchor.startRef === verse.verseRef &&
    anchor.endOffset === verse.text.length &&
    anchor.startOffset === 0;
  if (wholeVerse) {
    return "";
  }
  return phraseForAnchor(passages, anchor);
}

/**
 * The words an anchor covers, as one line. Empty when a verse is not displayed.
 *
 * @param passages - Passages on the screen.
 * @param anchor - The span to read.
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
