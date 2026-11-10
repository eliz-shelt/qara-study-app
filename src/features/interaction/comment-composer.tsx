import { useState } from "react";
import { Text, View } from "react-native";

import { Button } from "../../components/button";
import { TextField } from "../../components/text-field";
import { COMMENT_MESSAGES, parseCommentBody } from "./model/session-comments";
import type { PostCommentResult } from "./model/session-comments";

/**
 * The field a member uses after choosing a span.
 */
export function CommentComposer({
  phrase,
  isPosting,
  onPost,
}: {
  /** The selected words, shown so the comment is tied to them. */
  readonly phrase: string;
  /** True while the post is in flight. */
  readonly isPosting: boolean;
  /** Saves the trimmed comment. */
  readonly onPost: (body: string) => Promise<PostCommentResult>;
}) {
  const [body, setBody] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  /** Posts the comment and clears the field when it is saved. */
  function onPress(): void {
    const parsed = parseCommentBody(body);
    if (!parsed.ok) {
      setMessage(parsed.message);
      return;
    }
    onPost(parsed.body)
      .then((result) => {
        if (result.ok) {
          setBody("");
          setMessage(null);
          return;
        }
        setMessage(result.message);
      })
      .catch(() => {
        setMessage(COMMENT_MESSAGES.couldNotPost);
      });
  }

  return (
    <View className="gap-sm">
      {phrase.length > 0 ? (
        <Text className="text-caption text-muted">{phrase}</Text>
      ) : null}
      <TextField
        autoCapitalize="sentences"
        autoCorrect
        error={message ?? undefined}
        hint={phrase.length > 0 ? `Comment on: ${phrase}` : undefined}
        label="Comment"
        multiline
        onChangeText={(value) => {
          setBody(value);
          setMessage(null);
        }}
        placeholder="Write a comment"
        value={body}
      />
      <Button
        disabled={isPosting || body.trim().length === 0}
        label={isPosting ? "Posting…" : "Post comment"}
        onPress={onPress}
      />
    </View>
  );
}
