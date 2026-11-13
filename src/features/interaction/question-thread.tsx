import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { CommentThread } from "./reply-thread";
import type { ThreadActions } from "./reply-thread";
import {
  canMakeQuestionPublic,
  QUESTION_MESSAGES,
} from "./model/session-questions";
import type {
  QuestionWriteResult,
  ReaderQuestion,
} from "./model/session-questions";
import type { ReaderReply } from "./model/session-replies";

/**
 * A question and the replies nested under it.
 * The asker can make a private question public. Replies stay on this question.
 */
export function QuestionThread({
  question,
  replies,
  actions,
  phrase,
  isPublishing,
  onMakePublic,
}: {
  /** The question at the top of the thread. */
  readonly question: ReaderQuestion;
  /** Replies on this question, already nested. */
  readonly replies: readonly ReaderReply[];
  /** Reply and delete actions. */
  readonly actions: ThreadActions;
  /** Selected words, when the question is not already sitting on that span. */
  readonly phrase: string;
  /** True while a visibility change is in flight. */
  readonly isPublishing: boolean;
  /** Makes this question public. */
  readonly onMakePublic: (postId: string) => Promise<QuestionWriteResult>;
}) {
  const [message, setMessage] = useState<string | null>(null);
  const canPublish = canMakeQuestionPublic(question, actions.viewerId);
  const busy = actions.isSaving || isPublishing;

  /** Makes the question public and shows a message when the database refuses. */
  function onPressMakePublic(): void {
    if (busy) {
      return;
    }
    setMessage(null);
    onMakePublic(question.id)
      .then((result) => {
        if (!result.ok) {
          setMessage(result.message);
        }
      })
      .catch(() => {
        setMessage(QUESTION_MESSAGES.couldNotPublish);
      });
  }

  return (
    <CommentThread
      actions={actions}
      comment={question}
      header={
        <View className="gap-xs">
          <Text className="text-caption text-muted">
            {question.isPublic
              ? QUESTION_MESSAGES.publicQuestion
              : QUESTION_MESSAGES.privateQuestion}
          </Text>
          {phrase.length > 0 ? (
            <Text className="text-caption text-muted">{phrase}</Text>
          ) : null}
          {canPublish ? (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: busy }}
              onPress={onPressMakePublic}
            >
              <Text className="text-body text-accent">
                {QUESTION_MESSAGES.makePublic}
              </Text>
            </Pressable>
          ) : null}
          {message ? (
            <Text
              accessibilityLiveRegion="polite"
              className="text-body text-foreground"
            >
              {message}
            </Text>
          ) : null}
        </View>
      }
      replies={replies}
    />
  );
}
