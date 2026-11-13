import { useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

import { Button } from "../../components/button";
import { TextField } from "../../components/text-field";
import { COMMENT_MESSAGES } from "./model/session-comments";
import type { ReaderComment } from "./model/session-comments";
import { canDeleteThreadItem, REPLY_MESSAGES } from "./model/session-replies";
import type { ReaderReply, ReplyResult } from "./model/session-replies";
import { parseDiscussionContent } from "./model/voice-memo";
import type { VoiceRecording } from "./model/voice-memo";
import { VoiceMemoField } from "./voice-memo-field";
import { VoicePlayer } from "./voice-player";

/**
 * Who is reading, and how a reply or delete is saved.
 */
export type ThreadActions = {
  /** Signed-in user, or null while Auth is still starting. */
  readonly viewerId: string | null;
  /** True when the viewer leads the study. */
  readonly canModerate: boolean;
  /** True while a reply or delete is in flight. */
  readonly isSaving: boolean;
  /** Saves a reply on a comment or under another reply. */
  readonly onReply: (
    postId: string,
    parentReplyId: string | null,
    body: string,
    recording: VoiceRecording | null,
  ) => Promise<ReplyResult>;
  /** Deletes a comment. */
  readonly onDeleteComment: (postId: string) => Promise<ReplyResult>;
  /** Deletes a reply. */
  readonly onDeleteReply: (replyId: string) => Promise<ReplyResult>;
  /** False for a teen, or until the viewer's age is known. */
  readonly mayRecord: boolean;
};

/**
 * A comment and the replies nested under it. The whole thread stays on the
 * comment's span.
 */
export function CommentThread({
  comment,
  replies,
  actions,
  header,
}: {
  /** The comment at the top of the thread. */
  readonly comment: ReaderComment;
  /** Replies on this comment, already nested. */
  readonly replies: readonly ReaderReply[];
  /** Reply and delete actions. */
  readonly actions: ThreadActions;
  /** Optional label or action shown above the comment. Questions use this. */
  readonly header?: ReactNode;
}) {
  return (
    <View className="gap-xs rounded-md border border-line px-md py-sm">
      {header}
      <ThreadNode
        actions={actions}
        item={comment}
        nested={false}
        onDelete={() => actions.onDeleteComment(comment.id)}
        onReply={(body, recording) =>
          actions.onReply(comment.id, null, body, recording)
        }
      >
        {replies.map((reply) => (
          <ReplyNode
            actions={actions}
            key={reply.id}
            postId={comment.id}
            reply={reply}
          />
        ))}
      </ThreadNode>
    </View>
  );
}

/**
 * One reply and the replies nested under it.
 *
 * @param props - The reply, its comment, and the shared actions.
 * @param props.reply - This reply.
 * @param props.postId - Comment that owns the thread.
 * @param props.actions - Reply and delete actions.
 */
function ReplyNode({
  reply,
  postId,
  actions,
}: {
  readonly reply: ReaderReply;
  readonly postId: string;
  readonly actions: ThreadActions;
}) {
  return (
    <ThreadNode
      actions={actions}
      item={reply}
      nested
      onDelete={() => actions.onDeleteReply(reply.id)}
      onReply={(body, recording) =>
        actions.onReply(postId, reply.id, body, recording)
      }
    >
      {reply.replies.map((child) => (
        <ReplyNode
          actions={actions}
          key={child.id}
          postId={postId}
          reply={child}
        />
      ))}
    </ThreadNode>
  );
}

/**
 * The words, name, and actions shared by a comment and a reply.
 */
function ThreadNode({
  item,
  nested,
  actions,
  onDelete,
  onReply,
  children,
}: {
  /** Text and author the reader shows. */
  readonly item: {
    readonly authorId: string | null;
    readonly authorLabel: string | null;
    readonly body: string;
    readonly audioPath: string | null;
    readonly deleted: boolean;
  };
  /** True when this row is indented under its parent. */
  readonly nested: boolean;
  /** Used to decide whether Delete is shown. */
  readonly actions: ThreadActions;
  /** Deletes this row. */
  readonly onDelete: () => Promise<ReplyResult>;
  /** Saves a reply under this row. */
  readonly onReply: (
    body: string,
    recording: VoiceRecording | null,
  ) => Promise<ReplyResult>;
  /** Rows nested under this one. */
  readonly children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [deleteMessage, setDeleteMessage] = useState<string | null>(null);
  const canDelete = canDeleteThreadItem(
    item.authorId,
    item.deleted,
    actions.viewerId,
    actions.canModerate,
  );

  /** Deletes this row and shows a message when the database refuses. */
  function onPressDelete(): void {
    if (actions.isSaving) {
      return;
    }
    setDeleteMessage(null);
    onDelete()
      .then((result) => {
        if (!result.ok) {
          setDeleteMessage(result.message);
        }
      })
      .catch(() => {
        setDeleteMessage(REPLY_MESSAGES.couldNotDelete);
      });
  }

  const body = (
    <>
      <ItemBody item={item} />
      <View className="flex-row flex-wrap gap-md">
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: actions.isSaving }}
          onPress={() => {
            if (!actions.isSaving) {
              setOpen(true);
            }
          }}
        >
          <Text className="text-body text-accent">Reply</Text>
        </Pressable>
        {canDelete ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: actions.isSaving }}
            onPress={onPressDelete}
          >
            <Text className="text-body text-accent">Delete</Text>
          </Pressable>
        ) : null}
      </View>
      {deleteMessage ? (
        <Text
          accessibilityLiveRegion="polite"
          className="text-body text-foreground"
        >
          {deleteMessage}
        </Text>
      ) : null}
      {open ? (
        <ReplyComposer
          isSaving={actions.isSaving}
          mayRecord={actions.mayRecord}
          onPost={(body, recording) =>
            onReply(body, recording).then((result) => {
              if (result.ok) {
                setOpen(false);
              }
              return result;
            })
          }
        />
      ) : null}
      {children}
    </>
  );

  if (nested) {
    return <View className="gap-xs border-l border-line pl-md">{body}</View>;
  }
  return <View className="gap-xs">{body}</View>;
}

/**
 * The author and text, or the italic deleted marker with no name.
 *
 * @param props - The row to show.
 * @param props.item - Author label, body, and whether it was removed.
 */
function ItemBody({
  item,
}: {
  readonly item: {
    readonly authorLabel: string | null;
    readonly body: string;
    readonly audioPath: string | null;
    readonly deleted: boolean;
  };
}) {
  if (item.deleted) {
    return (
      <Text className="text-body italic text-foreground">
        {COMMENT_MESSAGES.deleted}
      </Text>
    );
  }
  return (
    <>
      {item.authorLabel !== null ? (
        <Text className="text-caption text-muted">{item.authorLabel}</Text>
      ) : null}
      {item.body.length > 0 ? (
        <Text className="text-body text-foreground">{item.body}</Text>
      ) : null}
      {item.audioPath !== null ? (
        <VoicePlayer audioPath={item.audioPath} />
      ) : null}
    </>
  );
}

/**
 * The field used to reply on a comment or under another reply.
 *
 * @param props - The save handler.
 * @param props.isSaving - True while a reply or delete is in flight.
 * @param props.mayRecord - False for a teen, or until the viewer's age is known.
 * @param props.onPost - Saves the reply text and an optional voice memo.
 */
function ReplyComposer({
  isSaving,
  mayRecord,
  onPost,
}: {
  readonly isSaving: boolean;
  /** False for a teen, or until the viewer's age is known. */
  readonly mayRecord: boolean;
  readonly onPost: (
    body: string,
    recording: VoiceRecording | null,
  ) => Promise<ReplyResult>;
}) {
  const [body, setBody] = useState("");
  const [recording, setRecording] = useState<VoiceRecording | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  /** Posts the reply and clears the field when it is saved. */
  function onPress(): void {
    const parsed = parseDiscussionContent(
      body,
      mayRecord ? recording : null,
      REPLY_MESSAGES,
    );
    if (!parsed.ok) {
      setMessage(parsed.message);
      return;
    }
    onPost(parsed.body, parsed.recording)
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
        setMessage(REPLY_MESSAGES.couldNotPost);
      });
  }

  return (
    <View className="gap-sm">
      <TextField
        autoCapitalize="sentences"
        autoCorrect
        error={message ?? undefined}
        label="Reply"
        multiline
        onChangeText={(value) => {
          setBody(value);
          setMessage(null);
        }}
        placeholder="Write a reply"
        value={body}
      />
      <VoiceMemoField
        disabled={isSaving}
        mayRecord={mayRecord}
        onCaptureState={(phase) => {
          setCapturing(phase === "recording");
        }}
        onRecording={setRecording}
        recording={recording}
      />
      <Button
        disabled={
          isSaving ||
          capturing ||
          (body.trim().length === 0 && recording === null)
        }
        label={isSaving ? "Posting…" : "Post reply"}
        onPress={onPress}
      />
    </View>
  );
}
