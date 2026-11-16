import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useState, type ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../../../../../../src/components/button";
import { ComingSoonScreen } from "../../../../../../src/components/coming-soon-screen";
import { ScreenHeader } from "../../../../../../src/components/screen-header";
import { useAuthSession } from "../../../../../../src/features/auth/use-auth-session";
import { facilitatePath } from "../../../../../../src/features/facilitate/model/facilitation-summary";
import { mayRecordVoice } from "../../../../../../src/features/interaction/model/voice-memo";
import { PublishedPassageList } from "../../../../../../src/features/interaction/published-passage-list";
import {
  useCreateSessionComment,
  useCreateSessionQuestion,
  useMakeQuestionPublic,
  useReplyMutations,
  useSaveVerseReactions,
  useSessionDiscussion,
  useSessionReactions,
} from "../../../../../../src/features/interaction/queries";
import {
  formatPassageReading,
  SESSION_READER_MESSAGES,
} from "../../../../../../src/features/sessions/model/session-reader";
import type {
  ReaderPassage,
  ReaderResource,
} from "../../../../../../src/features/sessions/model/session-reader";
import {
  formatMeetingAt,
  STUDY_SESSION_MESSAGES,
} from "../../../../../../src/features/sessions/model/study-sessions";
import { PublishedSessionEditor } from "../../../../../../src/features/sessions/published-session-editor";
import {
  usePublishedSessionEdits,
  useSession,
} from "../../../../../../src/features/sessions/queries";
import {
  isStudyLeader,
  studyPath,
} from "../../../../../../src/features/studies/model/study-membership";
import { ROLE_MESSAGES } from "../../../../../../src/features/studies/model/study-roles";
import {
  useOwnBirthdate,
  useStudyMembers,
  useStudyMembership,
} from "../../../../../../src/features/studies/queries";
import { readUuidParam } from "../../../../../../src/lib/route-params";

/**
 * Session reader at `/studies/[studyId]/sessions/[sessionId]`.
 */
export default function SessionScreen() {
  const params = useLocalSearchParams<{
    studyId: string;
    sessionId: string;
  }>();
  const studyId = readUuidParam(params.studyId);
  const sessionId = readUuidParam(params.sessionId);

  if (!studyId.ok) {
    return (
      <ComingSoonScreen
        title="Session"
        message="This page needs a valid study."
      />
    );
  }

  if (!sessionId.ok) {
    return (
      <ComingSoonScreen
        title="Session"
        message="This page needs a valid session."
      />
    );
  }

  return <SessionGate sessionId={sessionId.value} studyId={studyId.value} />;
}

/**
 * Loads the session and the caller's role.
 *
 * @param props - Route ids.
 * @param props.studyId - Study named in the route.
 * @param props.sessionId - Session to read.
 */
function SessionGate({
  studyId,
  sessionId,
}: {
  readonly studyId: string;
  readonly sessionId: string;
}) {
  const router = useRouter();
  const session = useSession(studyId, sessionId);
  const membership = useStudyMembership(studyId);
  const members = useStudyMembers(studyId);
  const edits = usePublishedSessionEdits(studyId, sessionId);
  const auth = useAuthSession();
  const published = session.data?.status === "published";
  const discussion = useSessionDiscussion(sessionId, published);
  const reactions = useSessionReactions(sessionId, published);
  const saveReactions = useSaveVerseReactions(sessionId);
  const createComment = useCreateSessionComment(studyId, sessionId);
  const createQuestion = useCreateSessionQuestion(studyId, sessionId);
  const publishQuestion = useMakeQuestionPublic(sessionId);
  const replies = useReplyMutations(studyId, sessionId);
  const birthdate = useOwnBirthdate();
  const mayRecord = mayRecordVoice(birthdate.isSuccess ? birthdate.data : null);
  const [message, setMessage] = useState<string | null>(null);
  const [linkMessage, setLinkMessage] = useState<string | null>(null);

  /** Returns to the study home. */
  function onBack(): void {
    const href: unknown = studyPath(studyId);
    router.replace(href as Href);
  }

  /** Publishes the draft. */
  function onPublish(): void {
    setMessage(null);
    edits
      .publish()
      .then((result) => {
        if (!result.ok) {
          setMessage(result.message);
        }
      })
      .catch(() => {
        setMessage(SESSION_READER_MESSAGES.couldNotPublish);
      });
  }

  /** Removes a passage from a published session. */
  function onRemovePassage(passageId: string): void {
    setMessage(null);
    edits
      .removePassage(passageId)
      .then((result) => {
        if (!result.ok) {
          setMessage(result.message);
        }
      })
      .catch(() => {
        setMessage(SESSION_READER_MESSAGES.couldNotRemovePassage);
      });
  }

  /** Opens a resource link. */
  function onOpenLink(url: string): void {
    setLinkMessage(null);
    Linking.openURL(url).catch(() => {
      setLinkMessage(SESSION_READER_MESSAGES.couldNotOpenLink);
    });
  }

  if (session.isPending) {
    return (
      <ReaderFrame onBack={onBack}>
        <Text className="text-body text-muted">Loading session…</Text>
      </ReaderFrame>
    );
  }

  if (session.isError || !session.data) {
    const detail =
      session.error instanceof Error
        ? session.error.message
        : SESSION_READER_MESSAGES.couldNotLoad;
    return (
      <ReaderFrame onBack={onBack}>
        <Text
          accessibilityLiveRegion="polite"
          className="text-body text-foreground"
        >
          {message ?? detail}
        </Text>
        <Button
          label="Try again"
          onPress={() => {
            setMessage(null);
            session.refetch().catch(() => {
              setMessage(SESSION_READER_MESSAGES.couldNotLoad);
            });
          }}
        />
      </ReaderFrame>
    );
  }

  const reader = session.data;
  const canLead =
    membership.data !== null &&
    membership.data !== undefined &&
    isStudyLeader(membership.data.role);
  const canEdit = canLead && reader.status === "published";
  const meeting =
    reader.meetingAt === null ? null : formatMeetingAt(reader.meetingAt);

  return (
    <ReaderFrame onBack={onBack} title={reader.title}>
      {reader.status === "draft" ? (
        <Text className="text-caption text-muted">
          {STUDY_SESSION_MESSAGES.draft}
        </Text>
      ) : null}
      {meeting ? (
        <Text className="text-body text-foreground">{meeting}</Text>
      ) : null}
      {canLead && reader.status === "published" ? (
        <Button
          label="Facilitate"
          onPress={() => {
            const href: unknown = facilitatePath(studyId, sessionId);
            router.push(href as Href);
          }}
        />
      ) : null}
      {canLead && reader.status === "draft" ? (
        <Button
          disabled={edits.isPublishing}
          label={edits.isPublishing ? "Publishing…" : "Publish"}
          onPress={onPublish}
        />
      ) : null}
      {message ? (
        <Text
          accessibilityLiveRegion="polite"
          className="text-body text-foreground"
        >
          {message}
        </Text>
      ) : null}
      {reader.notice ? (
        <Text className="text-body text-foreground">{reader.notice}</Text>
      ) : null}
      {reader.status === "published" ? (
        <PublishedPassageList
          actions={{
            canModerate: canLead,
            isSaving: replies.isSaving,
            mayRecord,
            onDeleteComment: replies.deleteComment,
            onDeleteReply: replies.deleteReply,
            onReply: replies.reply,
            viewerId: auth.status === "loading" ? null : auth.userId,
          }}
          canRemove={canEdit && !edits.isSaving}
          comments={discussion.data?.comments ?? []}
          commentsStatus={
            discussion.isError
              ? "error"
              : discussion.data === undefined
                ? "loading"
                : "ready"
          }
          isPosting={createComment.isPosting || createQuestion.isPosting}
          isPublishing={publishQuestion.isPublishing}
          memberIds={
            members.isPending
              ? null
              : (members.data ?? []).map((member) => member.userId)
          }
          membersMessage={
            members.isError
              ? members.error instanceof Error
                ? members.error.message
                : ROLE_MESSAGES.couldNotLoadMembers
              : null
          }
          onMakePublic={publishQuestion.makePublic}
          onPostComment={createComment.post}
          onPostQuestion={createQuestion.post}
          onRemovePassage={onRemovePassage}
          onRetryComments={() => discussion.refetch()}
          onRetryReactions={() => reactions.refetch()}
          onSaveReactions={saveReactions.save}
          passages={reader.passages}
          questions={discussion.data?.questions ?? []}
          reactions={{
            counts: reactions.data?.counts ?? [],
            own: reactions.data?.own ?? [],
          }}
          reactionsStatus={
            reactions.isError
              ? "error"
              : reactions.data === undefined
                ? "loading"
                : "ready"
          }
          replies={discussion.data?.replies ?? []}
          isSavingReactions={saveReactions.isSaving}
        />
      ) : (
        reader.passages.map((passage) => (
          <PassageView key={passage.id} passage={passage} />
        ))
      )}
      {canEdit ? (
        <PublishedSessionEditor edits={edits} resources={reader.resources} />
      ) : (
        reader.resources.map((resource) => (
          <ResourceView
            key={resource.id}
            onOpenLink={onOpenLink}
            resource={resource}
          />
        ))
      )}
      {linkMessage ? (
        <Text
          accessibilityLiveRegion="polite"
          className="text-body text-foreground"
        >
          {linkMessage}
        </Text>
      ) : null}
    </ReaderFrame>
  );
}

/**
 * One draft passage: its citation, verses, and footnotes.
 * Published passages use word taps instead.
 *
 * @param props - The passage.
 * @param props.passage - Verses and footnotes in reading order.
 */
function PassageView({ passage }: { readonly passage: ReaderPassage }) {
  return (
    <View className="gap-sm">
      <Text className="text-body text-foreground">{passage.label}</Text>
      {passage.verses.length > 0 ? (
        <Text className="text-body text-foreground" selectable>
          {formatPassageReading(passage.verses)}
        </Text>
      ) : null}
      {passage.footnotes.map((footnote) => (
        <Text className="text-body text-foreground" key={footnote.verseRef}>
          {footnote.body}
        </Text>
      ))}
    </View>
  );
}

/**
 * A note or link a member can read.
 *
 * @param props - The resource and a way to open its URL.
 * @param props.resource - Note or link.
 * @param props.onOpenLink - Opens a link URL.
 */
function ResourceView({
  resource,
  onOpenLink,
}: {
  readonly resource: ReaderResource;
  readonly onOpenLink: (url: string) => void;
}) {
  if (resource.type === "link" && resource.url) {
    const url = resource.url;
    return (
      <Pressable
        accessibilityRole="link"
        onPress={() => {
          onOpenLink(url);
        }}
      >
        <Text className="text-body text-accent">
          {resource.body ?? resource.url}
        </Text>
      </Pressable>
    );
  }

  if (!resource.body) {
    return null;
  }

  return (
    <Text className="text-body text-foreground" selectable>
      {resource.body}
    </Text>
  );
}

/**
 * Shared chrome for the reader: a way back to the study, then the page body.
 *
 * @param props - Back handler and body.
 * @param props.onBack - Returns to the study home.
 * @param props.children - Reader content.
 */
function ReaderFrame({
  onBack,
  title = "Session",
  children,
}: {
  readonly onBack: () => void;
  readonly title?: string;
  readonly children: ReactNode;
}) {
  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScreenHeader title={title} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >
        <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
          <View className="w-full max-w-xl self-center gap-md px-lg py-lg">
            <Button label="Study" onPress={onBack} />
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
