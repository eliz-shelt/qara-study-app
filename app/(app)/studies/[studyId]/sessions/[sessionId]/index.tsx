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
import { LoadingMessage } from "../../../../../../src/components/loading-message";
import { ComingSoonScreen } from "../../../../../../src/components/coming-soon-screen";
import { ScreenHeader } from "../../../../../../src/components/screen-header";
import { useAuthSession } from "../../../../../../src/features/auth/use-auth-session";
import { facilitatePath } from "../../../../../../src/features/facilitate/model/facilitation-summary";
import { GuideDemo } from "../../../../../../src/features/guides/guide-demo";
import { HelpMenu } from "../../../../../../src/features/guides/help-menu";
import { guideSteps } from "../../../../../../src/features/guides/model/guides";
import type { HintId } from "../../../../../../src/features/guides/model/guides";
import { useSeenGuidesState } from "../../../../../../src/features/guides/seen-guides";
import { RESPONSE_MESSAGES } from "../../../../../../src/features/interaction/model/response-panel";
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
  sessionActions,
  SESSION_READER_MESSAGES,
  translationName,
  type ReaderPassage,
  type ReaderResource,
  type SessionActionId,
} from "../../../../../../src/features/sessions/model/session-reader";
import {
  formatMeetingAt,
  STUDY_SESSION_MESSAGES,
} from "../../../../../../src/features/sessions/model/study-sessions";
import { PassageHeading } from "../../../../../../src/features/sessions/passage-heading";
import {
  DraftDetailsForm,
  PublishedSessionEditor,
} from "../../../../../../src/features/sessions/published-session-editor";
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
  const guides = useSeenGuidesState();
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
  const [interactionsOpen, setInteractionsOpen] = useState(false);
  const [editing, setEditing] = useState(false);

  /** Returns to the study home. */
  function onBack(): void {
    const href: unknown = studyPath(studyId);
    router.replace(href as Href);
  }

  /** Opens Prepare discussion for this session. */
  function onPrepare(): void {
    const href: unknown = facilitatePath(studyId, sessionId);
    router.push(href as Href);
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
        <LoadingMessage message="Loading session…" />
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
  const canEdit = canLead;
  const actions = sessionActions({
    isLeader: canLead,
    status: reader.status,
  });
  const meeting =
    reader.meetingAt === null ? null : formatMeetingAt(reader.meetingAt);

  const publishFooter =
    canLead && reader.status === "draft" ? (
      <View className="gap-sm">
        {message ? (
          <Text
            accessibilityLiveRegion="polite"
            className="text-body text-foreground"
          >
            {message}
          </Text>
        ) : null}
        <Button
          disabled={edits.isPublishing}
          label={edits.isPublishing ? "Publishing…" : "Publish"}
          onPress={onPublish}
        />
      </View>
    ) : null;

  const preface = (
    <View className="gap-lg">
      <Text className="text-caption text-muted">
        {translationName(reader.translation)}
      </Text>
      {reader.status === "draft" ? (
        <Text className="text-caption text-muted">
          {STUDY_SESSION_MESSAGES.draft}
        </Text>
      ) : null}
      {meeting ? (
        <Text className="text-body text-foreground">{meeting}</Text>
      ) : null}
    </View>
  );
  const following = (
    <View className="gap-xl">
      {reader.notice ? (
        <Text className="text-caption text-muted">{reader.notice}</Text>
      ) : null}
      {reader.status !== "draft" && message ? (
        <Text
          accessibilityLiveRegion="polite"
          className="text-body text-foreground"
        >
          {message}
        </Text>
      ) : null}
      {canEdit && editing ? (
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
    </View>
  );

  const helpIds: HintId[] = [];
  if (reader.status === "published") {
    helpIds.push("respond");
    if (canLead) {
      helpIds.push("prepareDiscussion");
    }
  }
  if (canLead && reader.status === "draft") {
    helpIds.push("publish");
  }
  const help = <HelpMenu ids={helpIds} />;

  return (
    <>
      <ReaderFrame
        bounded={reader.status === "published"}
        footer={publishFooter}
        help={help}
        onBack={onBack}
        title={reader.title}
      >
        {reader.status === "published" ? (
          <PublishedPassageList
            following={following}
            header={
              <View>
                <ScreenHeader
                  help={help}
                  onBack={onBack}
                  title={reader.title}
                />
                <View className="w-full max-w-xl self-center px-lg pb-md">
                  <SessionActions
                    actions={actions}
                    editing={editing}
                    interactionsOpen={interactionsOpen}
                    onEdit={() => {
                      setEditing((current) => !current);
                    }}
                    onPrepare={onPrepare}
                    onToggleInteractions={() => {
                      setInteractionsOpen((current) => !current);
                    }}
                  />
                </View>
              </View>
            }
            interactionsOpen={interactionsOpen}
            preface={preface}
            actions={{
              canModerate: canLead,
              isSaving: replies.isSaving,
              mayRecord,
              onDeleteComment: replies.deleteComment,
              onDeleteReply: replies.deleteReply,
              onReply: replies.reply,
              viewerId: auth.status === "loading" ? null : auth.userId,
            }}
            canRemove={canEdit && editing && !edits.isSaving}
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
            isSavingReactions={saveReactions.isSaving}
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
          />
        ) : (
          <View className="gap-xl">
            <SessionActions
              actions={actions}
              editing={editing}
              interactionsOpen={interactionsOpen}
              onEdit={() => {
                setEditing((current) => !current);
              }}
              onPrepare={onPrepare}
              onToggleInteractions={() => {
                setInteractionsOpen((current) => !current);
              }}
            />
            {canEdit && editing ? (
              <DraftDetailsForm
                edits={edits}
                key={`${reader.title}:${reader.meetingAt ?? ""}`}
                meetingAt={reader.meetingAt}
                title={reader.title}
              />
            ) : null}
            {preface}
            {reader.passages.map((passage, index) => (
              <PassageView
                divided={index > 0}
                key={passage.id}
                onRemove={
                  canEdit && editing && !edits.isSaving
                    ? () => {
                        onRemovePassage(passage.id);
                      }
                    : undefined
                }
                passage={passage}
              />
            ))}
            {following}
          </View>
        )}
      </ReaderFrame>
      {reader.status === "published" && guides.shouldShow("join-session") ? (
        <GuideDemo
          onDone={() => {
            guides.dismiss("join-session");
          }}
          steps={guideSteps("join-session")}
        />
      ) : null}
    </>
  );
}

/**
 * One draft passage: its citation, verses, and footnotes.
 * A published passage opens a verse in the response panel.
 *
 * @param props - The passage.
 * @param props.passage - Verses and footnotes in reading order.
 * @param props.divided - True when a rule separates this passage from the one above it.
 * @param props.onRemove - Removes this passage while the leader is editing.
 */
function PassageView({
  passage,
  divided = false,
  onRemove,
}: {
  readonly passage: ReaderPassage;
  /** True when a rule should separate this passage from the one above it. */
  readonly divided?: boolean;
  /** Removes this passage. Omitted while the leader is not editing. */
  readonly onRemove?: () => void;
}) {
  return (
    <View className={divided ? "gap-lg border-t border-line pt-lg" : "gap-lg"}>
      <PassageHeading label={passage.label} />
      {onRemove ? (
        <Pressable
          accessibilityRole="button"
          className="self-start justify-center py-md"
          onPress={onRemove}
        >
          <Text className="text-body text-accent">Remove passage</Text>
        </Pressable>
      ) : null}
      {passage.verses.length > 0 ? (
        <Text className="text-passage text-foreground" selectable>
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
        className="self-start justify-center py-md"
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
 * Buttons under the session title. Show interactions is first.
 * Prepare discussion and Edit follow it for a leader.
 *
 * @param props - The actions this person can use.
 * @param props.actions - Controls in display order.
 * @param props.editing - True while Edit shows Done.
 * @param props.interactionsOpen - True while the response list is open.
 * @param props.onEdit - Toggles the editor.
 * @param props.onPrepare - Opens Prepare discussion.
 * @param props.onToggleInteractions - Shows or hides the response list.
 */
function SessionActions({
  actions,
  editing,
  interactionsOpen,
  onEdit,
  onPrepare,
  onToggleInteractions,
}: {
  readonly actions: readonly SessionActionId[];
  readonly editing: boolean;
  readonly interactionsOpen: boolean;
  readonly onEdit: () => void;
  readonly onPrepare: () => void;
  readonly onToggleInteractions: () => void;
}) {
  if (actions.length === 0) {
    return null;
  }
  return (
    <View className="items-center gap-sm">
      {actions.map((action) => {
        if (action === "interactions") {
          return (
            <Button
              expanded={interactionsOpen}
              key={action}
              label={
                interactionsOpen
                  ? RESPONSE_MESSAGES.hideInteractions
                  : RESPONSE_MESSAGES.showInteractions
              }
              onPress={onToggleInteractions}
            />
          );
        }
        if (action === "prepare") {
          return (
            <Button
              key={action}
              label="Prepare discussion"
              onPress={onPrepare}
            />
          );
        }
        return (
          <Button
            key={action}
            label={editing ? "Done" : "Edit"}
            onPress={onEdit}
          />
        );
      })}
    </View>
  );
}

/**
 * Shared chrome for the reader. Back returns to the study.
 *
 * @param props - Back handler and body.
 * @param props.onBack - Returns to the study home.
 * @param props.title - Session title once it has loaded.
 * @param props.help - Help for this session.
 * @param props.footer - The draft Publish action, kept below the passage.
 * @param props.bounded - True when the body fills the screen and scrolls itself.
 * @param props.children - Reader content.
 */
function ReaderFrame({
  onBack,
  title = "Session",
  bounded = false,
  help = null,
  footer = null,
  children,
}: {
  readonly onBack: () => void;
  readonly title?: string;
  readonly bounded?: boolean;
  /** Help for this session. */
  readonly help?: ReactNode;
  readonly footer?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <SafeAreaView className="flex-1 bg-background" style={{ flex: 1 }}>
      {bounded ? null : (
        <ScreenHeader help={help} onBack={onBack} title={title} />
      )}
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
        style={{ flex: 1 }}
      >
        {bounded ? (
          <View className="flex-1" style={{ flex: 1 }}>
            {children}
          </View>
        ) : (
          <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
            <View className="w-full max-w-xl self-center gap-xl px-lg py-lg">
              {children}
            </View>
          </ScrollView>
        )}
        {footer ? (
          <View className="w-full max-w-xl self-center px-lg pb-md">
            {footer}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
