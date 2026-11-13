import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Button } from "../../components/button";
import { TextField } from "../../components/text-field";
import { COMMENT_MESSAGES } from "./model/session-comments";
import type { PostCommentResult } from "./model/session-comments";
import { QUESTION_MESSAGES } from "./model/session-questions";
import { parseDiscussionContent } from "./model/voice-memo";
import type { VoiceRecording } from "./model/voice-memo";
import { VoiceMemoField } from "./voice-memo-field";

/**
 * What the member is writing on the selected span.
 */
type ComposerMode = "comment" | "question";

/**
 * Who can read a question the member is about to post.
 */
type QuestionVisibility = "public" | "private";

/**
 * A comment or question ready to save on the selected span.
 */
export type SpanDraft =
  | {
      readonly kind: "comment";
      readonly body: string;
      readonly recording: VoiceRecording | null;
    }
  | {
      readonly kind: "question";
      readonly body: string;
      readonly isPublic: boolean;
      readonly recording: VoiceRecording | null;
    };

/**
 * The field a member uses after choosing a span.
 * A question can be public to the study or private to the asker and leaders.
 */
export function SpanComposer({
  phrase,
  isPosting,
  onPost,
  mayRecord,
}: {
  /** The selected words, shown so the post is tied to them. */
  readonly phrase: string;
  /** True while a post is in flight. */
  readonly isPosting: boolean;
  /** Saves the trimmed comment or question. */
  readonly onPost: (draft: SpanDraft) => Promise<PostCommentResult>;
  /** False for a teen, or until the viewer's age is known. */
  readonly mayRecord: boolean;
}) {
  const [mode, setMode] = useState<ComposerMode>("comment");
  const [visibility, setVisibility] = useState<QuestionVisibility>("public");
  const [body, setBody] = useState("");
  const [recording, setRecording] = useState<VoiceRecording | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const isQuestion = mode === "question";
  const messages = isQuestion ? QUESTION_MESSAGES : COMMENT_MESSAGES;

  /** Switches between a comment and a question and clears the last error. */
  function onMode(next: ComposerMode): void {
    setMode(next);
    setRecording(null);
    setMessage(null);
  }

  /** Posts the draft and clears the field when it is saved. */
  function onPress(): void {
    const parsed = parseDiscussionContent(
      body,
      mayRecord ? recording : null,
      messages,
    );
    if (!parsed.ok) {
      setMessage(parsed.message);
      return;
    }
    const draft: SpanDraft = isQuestion
      ? {
          kind: "question",
          body: parsed.body,
          isPublic: visibility === "public",
          recording: parsed.recording,
        }
      : { kind: "comment", body: parsed.body, recording: parsed.recording };
    onPost(draft)
      .then((result) => {
        if (result.ok) {
          setBody("");
          setRecording(null);
          setMessage(null);
          return;
        }
        setMessage(result.message);
      })
      .catch(() => {
        setMessage(
          isQuestion
            ? QUESTION_MESSAGES.couldNotPost
            : COMMENT_MESSAGES.couldNotPost,
        );
      });
  }

  const label = isQuestion
    ? QUESTION_MESSAGES.questionMode
    : QUESTION_MESSAGES.commentMode;
  const submitLabel = isPosting
    ? QUESTION_MESSAGES.posting
    : isQuestion
      ? QUESTION_MESSAGES.postQuestion
      : "Post comment";

  return (
    <View className="gap-sm">
      {phrase.length > 0 ? (
        <Text className="text-caption text-muted">{phrase}</Text>
      ) : null}
      <View className="flex-row flex-wrap gap-sm">
        <Choice
          label={QUESTION_MESSAGES.commentMode}
          onPress={() => {
            onMode("comment");
          }}
          selected={mode === "comment"}
        />
        <Choice
          label={QUESTION_MESSAGES.questionMode}
          onPress={() => {
            onMode("question");
          }}
          selected={isQuestion}
        />
      </View>
      {isQuestion ? (
        <View className="gap-xs">
          <View className="flex-row flex-wrap gap-sm">
            <Choice
              label={QUESTION_MESSAGES.publicChoice}
              onPress={() => {
                setVisibility("public");
              }}
              selected={visibility === "public"}
            />
            <Choice
              label={QUESTION_MESSAGES.privateChoice}
              onPress={() => {
                setVisibility("private");
              }}
              selected={visibility === "private"}
            />
          </View>
          <Text className="text-caption text-muted">
            {visibility === "public"
              ? QUESTION_MESSAGES.publicHint
              : QUESTION_MESSAGES.privateHint}
          </Text>
        </View>
      ) : null}
      <TextField
        autoCapitalize="sentences"
        autoCorrect
        error={message ?? undefined}
        hint={phrase.length > 0 ? `${label} on: ${phrase}` : undefined}
        label={label}
        multiline
        onChangeText={(value) => {
          setBody(value);
          setMessage(null);
        }}
        placeholder={isQuestion ? "Write a question" : "Write a comment"}
        value={body}
      />
      <VoiceMemoField
        key={mode}
        disabled={isPosting}
        mayRecord={mayRecord}
        onCaptureState={(phase) => {
          setCapturing(phase === "recording");
        }}
        onRecording={setRecording}
        recording={recording}
      />
      <Button
        disabled={
          isPosting ||
          capturing ||
          (body.trim().length === 0 && recording === null)
        }
        label={submitLabel}
        onPress={onPress}
      />
    </View>
  );
}

/**
 * One option in the comment/question or public/private choice.
 *
 * @param props - The label, whether it is the current choice, and the press handler.
 * @param props.label - Visible text.
 * @param props.selected - True when this option is the current choice.
 * @param props.onPress - Selects this option.
 */
function Choice({
  label,
  selected,
  onPress,
}: {
  readonly label: string;
  readonly selected: boolean;
  readonly onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={
        selected
          ? "rounded-md bg-accent px-md py-sm"
          : "rounded-md border border-line px-md py-sm"
      }
      onPress={onPress}
    >
      <Text
        className={
          selected
            ? "text-body text-accent-foreground"
            : "text-body text-foreground"
        }
      >
        {label}
      </Text>
    </Pressable>
  );
}
