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
import { GuideDemo } from "../../../../../../src/features/guides/guide-demo";
import { Hint } from "../../../../../../src/features/guides/hint";
import { guideSteps } from "../../../../../../src/features/guides/model/guides";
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
  SESSION_READER_MESSAGES,
  translationName,
} from "../../../../../../src/features/sessions/model/session-reader";
import type {
  ReaderPassage,
  ReaderResource,
} from "../../../../../../src/features/sessions/model/session-reader";
import {
  formatMeetingAt,
  STUDY_SESSION_MESSAGES,
} from "../../../../../../src/features/sessions/model/study-sessions";
import { PassageHeading } from "../../../../../../src/features/sessions/passage-heading";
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
  const [toolsVisible, setToolsVisible] = useState(true);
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

  const publishFooter =
    toolsVisible && canLead && reader.status === "draft" ? (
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
        <Hint id="publish" />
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
      {reader.status === "published" && toolsVisible ? (
        <View className="gap-sm">
          <Hint id="respond" />
          <Hint id="hideTools" />
        </View>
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
      {toolsVisible && canEdit && editing ? (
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

  return (
    <>
      <ReaderFrame
        bounded={reader.status === "published"}
        footer={publishFooter}
        interactionsOpen={interactionsOpen}
        onBack={onBack}
        onToggleInteractions={
          toolsVisible && reader.status === "published"
            ? () => {
                setInteractionsOpen((current) => !current);
              }
            : undefined
        }
        onToggleTools={() => {
          setToolsVisible((current) => !current);
        }}
        title={reader.title}
        toolsVisible={toolsVisible}
      >
        {reader.status === "published" ? (
          <PublishedPassageList
            following={following}
            header={
              toolsVisible ? (
                <View>
                  <ScreenHeader onBack={onBack} title={reader.title} />
                  {canLead ? (
                    <View className="w-full max-w-xl self-center gap-sm px-lg pb-md">
                      <View className="flex-row flex-wrap justify-center gap-sm">
                        <Button
                          label="Prepare discussion"
                          onPress={onPrepare}
                        />
                        <Button
                          label={editing ? "Done" : "Edit"}
                          onPress={() => {
                            setEditing((current) => !current);
                          }}
                        />
                      </View>
                      <Hint id="prepareDiscussion" />
                    </View>
                  ) : null}
                </View>
              ) : null
            }
            interactionsOpen={toolsVisible && interactionsOpen}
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
            toolsVisible={toolsVisible}
          />
        ) : (
          <View className="gap-xl">
            {preface}
            {reader.passages.map((passage, index) => (
              <PassageView
                divided={index > 0}
                key={passage.id}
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
 */
function PassageView({
  passage,
  divided = false,
}: {
  readonly passage: ReaderPassage;
  /** True when a rule should separate this passage from the one above it. */
  readonly divided?: boolean;
}) {
  return (
    <View className={divided ? "gap-lg border-t border-line pt-lg" : "gap-lg"}>
      <PassageHeading label={passage.label} />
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
 * Shared chrome for the reader. Back returns to the study.
 * Hide tools leaves the passage and restores Back when the tools return.
 *
 * @param props - Back handler, tool visibility, and body.
 * @param props.onBack - Returns to the study home.
 * @param props.title - Session title once it has loaded.
 * @param props.toolsVisible - Whether Back and the tools are showing.
 * @param props.onToggleTools - Hides or brings back the tools. Omitted while loading.
 * @param props.footer - The draft Publish action, kept below the passage.
 * @param props.bounded - True when the body fills the screen and scrolls itself.
 * @param props.interactionsOpen - True when the full response list is showing.
 * @param props.onToggleInteractions - Shows or hides that list. Omitted for a draft.
 * @param props.children - Reader content.
 */
function ReaderFrame({
  onBack,
  title = "Session",
  toolsVisible = true,
  onToggleTools,
  interactionsOpen = false,
  onToggleInteractions,
  bounded = false,
  footer = null,
  children,
}: {
  readonly onBack: () => void;
  readonly title?: string;
  readonly toolsVisible?: boolean;
  readonly onToggleTools?: () => void;
  readonly interactionsOpen?: boolean;
  readonly onToggleInteractions?: () => void;
  readonly bounded?: boolean;
  readonly footer?: ReactNode;
  readonly children: ReactNode;
}) {
  const showHeader = toolsVisible || onToggleTools === undefined;
  return (
    <SafeAreaView className="flex-1 bg-background" style={{ flex: 1 }}>
      {onToggleTools || onToggleInteractions ? (
        <View className="flex-row flex-wrap gap-lg px-lg pt-md">
          {onToggleTools ? (
            <Pressable
              accessibilityRole="button"
              className="justify-center py-md"
              onPress={onToggleTools}
            >
              <Text className="text-body text-accent">
                {toolsVisible ? "Hide tools" : "Show tools"}
              </Text>
            </Pressable>
          ) : null}
          {onToggleInteractions ? (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: interactionsOpen }}
              className="justify-center py-md"
              onPress={onToggleInteractions}
            >
              <Text className="text-body text-accent">
                {interactionsOpen
                  ? RESPONSE_MESSAGES.hideInteractions
                  : RESPONSE_MESSAGES.showInteractions}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {showHeader && !bounded ? (
        <ScreenHeader onBack={onBack} title={title} />
      ) : null}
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
