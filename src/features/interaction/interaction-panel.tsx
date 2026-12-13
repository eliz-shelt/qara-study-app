import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

import { LoadingMessage } from "../../components/loading-message";
import { decodeVerseRef } from "../../lib/bible";
import { superscriptVerseNumber } from "../sessions/model/session-reader";
import type {
  ReaderPassage,
  ReaderVerse,
} from "../sessions/model/session-reader";
import { COMMENT_MESSAGES } from "./model/session-comments";
import type { ReaderComment } from "./model/session-comments";
import { postsEndingAt } from "./model/session-questions";
import type { PlacedPost, ReaderQuestion } from "./model/session-questions";
import { RESPONSE_MESSAGES } from "./model/response-panel";
import type { TextAnchor } from "./model/text-anchor";
import {
  countsForVerse,
  ownReactionType,
  REACTION_CHOICES,
  REACTION_MESSAGES,
} from "./model/verse-reactions";
import type {
  OwnReaction,
  ReactionCount,
  ReactionType,
} from "./model/verse-reactions";
import { ReactionSummary, VerseReactions } from "./verse-reactions";

/**
 * One comment or question ending on a verse.
 */
type VersePost =
  | { readonly kind: "comment"; readonly comment: ReaderComment }
  | { readonly kind: "question"; readonly question: ReaderQuestion };

/**
 * The side panel for one verse, and the optional list of every response.
 */
export function InteractionPanel({
  interactionsOpen,
  verse,
  onClose,
  onSelectVerse,
  passages,
  comments,
  publicQuestions,
  privateQuestions,
  unanchored,
  counts,
  own,
  reactionsReady,
  reactionsDisabled,
  onChooseReaction,
  composer,
  phraseFor,
  renderComment,
  renderQuestion,
}: {
  /** True when the full response list stays open beside the passage. */
  readonly interactionsOpen: boolean;
  /** The verse being answered, or null when only the full list is open. */
  readonly verse: ReaderVerse | null;
  /** Closes the open verse. The full list stays when it was turned on. */
  readonly onClose: () => void;
  /** Opens the panel on a verse named in the full list. */
  readonly onSelectVerse: (verseRef: number) => void;
  /** Passages in leader order, used to list responses by verse. */
  readonly passages: readonly ReaderPassage[];
  /** Anchored comments. */
  readonly comments: readonly ReaderComment[];
  /** Anchored public questions. */
  readonly publicQuestions: readonly ReaderQuestion[];
  /** Private questions the viewer may read. */
  readonly privateQuestions: readonly ReaderQuestion[];
  /** Comments and questions whose verses were removed. */
  readonly unanchored: readonly PlacedPost[];
  /** Reaction counts for the session. */
  readonly counts: readonly ReactionCount[];
  /** The viewer's own reactions. */
  readonly own: readonly OwnReaction[];
  /** False while reaction counts are still loading or failed. */
  readonly reactionsReady: boolean;
  /** True while a reaction save is in flight. */
  readonly reactionsDisabled: boolean;
  /** Sets or clears the viewer's reaction on one verse. */
  readonly onChooseReaction: (verseRef: number, type: ReactionType) => void;
  /** The comment and question field for the open verse. */
  readonly composer: ReactNode;
  /** The words an anchor covers. */
  readonly phraseFor: (anchor: TextAnchor) => string;
  /** Draws one comment and its replies. */
  readonly renderComment: (comment: ReaderComment, phrase: string) => ReactNode;
  /** Draws one question and its replies. */
  readonly renderQuestion: (
    question: ReaderQuestion,
    phrase: string,
  ) => ReactNode;
}) {
  const others = interactionsOpen
    ? listedVerses(passages, verse?.verseRef ?? null)
    : [];
  const sessionHasResponses =
    comments.length > 0 ||
    publicQuestions.length > 0 ||
    privateQuestions.length > 0 ||
    unanchored.length > 0 ||
    counts.some((row) => row.count > 0);

  return (
    <View className="gap-lg">
      {verse ? (
        <VerseTools
          comments={comments}
          composer={composer}
          counts={counts}
          onChooseReaction={onChooseReaction}
          onClose={onClose}
          own={own}
          phraseFor={phraseFor}
          privateQuestions={privateQuestions}
          publicQuestions={publicQuestions}
          reactionsDisabled={reactionsDisabled}
          reactionsReady={reactionsReady}
          renderComment={renderComment}
          renderQuestion={renderQuestion}
          verse={verse}
        />
      ) : (
        <Text className="text-body text-foreground">
          {RESPONSE_MESSAGES.chooseVerse}
        </Text>
      )}
      {interactionsOpen ? (
        <View className="gap-lg">
          <Text className="text-body text-foreground">
            {RESPONSE_MESSAGES.responses}
          </Text>
          {!sessionHasResponses ? (
            <Text className="text-caption text-muted">
              {RESPONSE_MESSAGES.noResponses}
            </Text>
          ) : null}
          {others.map((item) => (
            <VerseResponses
              comments={comments}
              counts={counts}
              key={item.verseRef}
              onSelectVerse={onSelectVerse}
              phraseFor={phraseFor}
              privateQuestions={privateQuestions}
              publicQuestions={publicQuestions}
              renderComment={renderComment}
              renderQuestion={renderQuestion}
              verse={item}
            />
          ))}
          {unanchored.length > 0 ? (
            <View className="gap-sm">
              <Text className="text-body text-foreground">
                {COMMENT_MESSAGES.unanchored}
              </Text>
              {unanchored.map((post) => (
                <Posted
                  key={
                    post.kind === "comment" ? post.comment.id : post.question.id
                  }
                  phraseFor={phraseFor}
                  post={
                    post.kind === "comment"
                      ? { kind: "comment", comment: post.comment }
                      : { kind: "question", question: post.question }
                  }
                  renderComment={renderComment}
                  renderQuestion={renderQuestion}
                />
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/**
 * Reactions, existing responses, and the field for one open verse.
 */
function VerseTools({
  verse,
  onClose,
  comments,
  publicQuestions,
  privateQuestions,
  counts,
  own,
  reactionsReady,
  reactionsDisabled,
  onChooseReaction,
  composer,
  phraseFor,
  renderComment,
  renderQuestion,
}: {
  readonly verse: ReaderVerse;
  readonly onClose: () => void;
  readonly comments: readonly ReaderComment[];
  readonly publicQuestions: readonly ReaderQuestion[];
  readonly privateQuestions: readonly ReaderQuestion[];
  readonly counts: readonly ReactionCount[];
  readonly own: readonly OwnReaction[];
  readonly reactionsReady: boolean;
  readonly reactionsDisabled: boolean;
  readonly onChooseReaction: (verseRef: number, type: ReactionType) => void;
  readonly composer: ReactNode;
  readonly phraseFor: (anchor: TextAnchor) => string;
  readonly renderComment: (comment: ReaderComment, phrase: string) => ReactNode;
  readonly renderQuestion: (
    question: ReaderQuestion,
    phrase: string,
  ) => ReactNode;
}) {
  const posts = postsOnVerse(
    comments,
    publicQuestions,
    privateQuestions,
    verse.verseRef,
  );
  return (
    <View className="gap-lg">
      <View className="flex-row items-center justify-between gap-md">
        <Text className="text-body text-foreground">{verse.citation}</Text>
        <Pressable
          accessibilityLabel={RESPONSE_MESSAGES.close}
          accessibilityRole="button"
          className="items-center justify-center rounded-sm border border-line px-md py-md"
          onPress={onClose}
        >
          <Text className="text-body text-foreground">X</Text>
        </Pressable>
      </View>
      <Text className="text-passage text-foreground" selectable>
        {superscriptVerseNumber(decodeVerseRef(verse.verseRef).verse)}{" "}
        {verse.text}
      </Text>
      <View className="gap-sm">
        <Text className="text-body text-foreground">
          {RESPONSE_MESSAGES.reactions}
        </Text>
        {reactionsReady ? (
          <VerseReactions
            disabled={reactionsDisabled}
            onChoose={(type) => {
              onChooseReaction(verse.verseRef, type);
            }}
            ownType={ownReactionType(verse.verseRef, own)}
            totals={countsForVerse(verse.verseRef, counts)}
          />
        ) : (
          <LoadingMessage message={REACTION_MESSAGES.loading} tone="caption" />
        )}
      </View>
      <PostList
        phraseFor={phraseFor}
        posts={posts}
        renderComment={renderComment}
        renderQuestion={renderQuestion}
      />
      {composer}
    </View>
  );
}

/**
 * Responses already on one verse in the full list. The citation opens that verse.
 */
function VerseResponses({
  verse,
  comments,
  publicQuestions,
  privateQuestions,
  counts,
  onSelectVerse,
  phraseFor,
  renderComment,
  renderQuestion,
}: {
  readonly verse: ReaderVerse;
  readonly comments: readonly ReaderComment[];
  readonly publicQuestions: readonly ReaderQuestion[];
  readonly privateQuestions: readonly ReaderQuestion[];
  readonly counts: readonly ReactionCount[];
  readonly onSelectVerse: (verseRef: number) => void;
  readonly phraseFor: (anchor: TextAnchor) => string;
  readonly renderComment: (comment: ReaderComment, phrase: string) => ReactNode;
  readonly renderQuestion: (
    question: ReaderQuestion,
    phrase: string,
  ) => ReactNode;
}) {
  const posts = postsOnVerse(
    comments,
    publicQuestions,
    privateQuestions,
    verse.verseRef,
  );
  const totals = countsForVerse(verse.verseRef, counts);
  const hasReactions = REACTION_CHOICES.some(
    (choice) => totals[choice.type] > 0,
  );
  if (posts.length === 0 && !hasReactions) {
    return null;
  }
  return (
    <View className="gap-sm">
      <Pressable
        accessibilityRole="button"
        className="self-start justify-center py-md"
        onPress={() => {
          onSelectVerse(verse.verseRef);
        }}
      >
        <Text className="text-body text-accent">{verse.citation}</Text>
      </Pressable>
      <ReactionSummary totals={totals} />
      <PostList
        phraseFor={phraseFor}
        posts={posts}
        renderComment={renderComment}
        renderQuestion={renderQuestion}
      />
    </View>
  );
}

/**
 * Draws the posts on one verse.
 */
function PostList({
  posts,
  phraseFor,
  renderComment,
  renderQuestion,
}: {
  readonly posts: readonly VersePost[];
  readonly phraseFor: (anchor: TextAnchor) => string;
  readonly renderComment: (comment: ReaderComment, phrase: string) => ReactNode;
  readonly renderQuestion: (
    question: ReaderQuestion,
    phrase: string,
  ) => ReactNode;
}) {
  if (posts.length === 0) {
    return null;
  }
  return (
    <View className="gap-sm">
      {posts.map((post) => (
        <Posted
          key={post.kind === "comment" ? post.comment.id : post.question.id}
          phraseFor={phraseFor}
          post={post}
          renderComment={renderComment}
          renderQuestion={renderQuestion}
        />
      ))}
    </View>
  );
}

/**
 * Draws one post with the words it is attached to.
 */
function Posted({
  post,
  phraseFor,
  renderComment,
  renderQuestion,
}: {
  readonly post: VersePost;
  readonly phraseFor: (anchor: TextAnchor) => string;
  readonly renderComment: (comment: ReaderComment, phrase: string) => ReactNode;
  readonly renderQuestion: (
    question: ReaderQuestion,
    phrase: string,
  ) => ReactNode;
}) {
  if (post.kind === "comment") {
    return renderComment(post.comment, phraseFor(post.comment.anchor));
  }
  return renderQuestion(post.question, phraseFor(post.question.anchor));
}

/**
 * Comments and questions that end on one verse, oldest first.
 * Private questions stay with that verse.
 *
 * @param comments - Anchored comments.
 * @param publicQuestions - Anchored public questions.
 * @param privateQuestions - Private questions the viewer may read.
 * @param verseRef - Verse the span ends in.
 * @returns Those posts.
 */
function postsOnVerse(
  comments: readonly ReaderComment[],
  publicQuestions: readonly ReaderQuestion[],
  privateQuestions: readonly ReaderQuestion[],
  verseRef: number,
): readonly VersePost[] {
  const placed = postsEndingAt(comments, publicQuestions, verseRef);
  const privateOnVerse = privateQuestions
    .filter((question) => question.anchor.endRef === verseRef)
    .map((question): VersePost => ({
      kind: "question",
      question,
    }));
  return [...placed, ...privateOnVerse].sort((left, right) =>
    stamp(left).localeCompare(stamp(right)),
  );
}

/**
 * Verses in the full list, skipping the one already open at the top.
 *
 * @param passages - Passages in leader order.
 * @param openVerseRef - The verse whose tools are already showing, or null.
 * @returns The remaining verses in reading order.
 */
function listedVerses(
  passages: readonly ReaderPassage[],
  openVerseRef: number | null,
): readonly ReaderVerse[] {
  return passages
    .flatMap((passage) => passage.verses)
    .filter((verse) => verse.verseRef !== openVerseRef);
}

/**
 * The timestamp used to keep a verse's posts in reading order.
 *
 * @param post - A comment or question on that verse.
 * @returns Its created-at value.
 */
function stamp(post: VersePost): string {
  return post.kind === "comment"
    ? post.comment.createdAt
    : post.question.createdAt;
}
