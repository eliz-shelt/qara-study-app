import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../../../../src/components/button";
import { LoadingMessage } from "../../../../src/components/loading-message";
import { ScreenHeader } from "../../../../src/components/screen-header";
import { HelpMenu } from "../../../../src/features/guides/help-menu";
import type { HintId } from "../../../../src/features/guides/model/guides";
import { sessionPath } from "../../../../src/features/sessions/model/session-reader";
import {
  formatMeetingAt,
  newSessionPath,
  STUDY_SESSION_MESSAGES,
} from "../../../../src/features/sessions/model/study-sessions";
import { useStudySessions } from "../../../../src/features/sessions/queries";
import { MemberTools } from "../../../../src/features/studies/member-tools";
import {
  isStudyLeader,
  STUDIES_MESSAGES,
  STUDIES_PATH,
  studiesListRoleLabel,
} from "../../../../src/features/studies/model/study-membership";
import type { StudyMembership } from "../../../../src/features/studies/model/study-membership";
import {
  useSharedInvite,
  useStudyMembership,
} from "../../../../src/features/studies/queries";
import { readUuidParam } from "../../../../src/lib/route-params";

/**
 * Study home at `/studies/[studyId]`. The title is the study name.
 * The session list is the body. Back opens Studies.
 */
export default function StudyScreen() {
  const params = useLocalSearchParams<{ studyId: string }>();
  const studyId = readUuidParam(params.studyId);

  if (!studyId.ok) {
    return <UnavailableStudy />;
  }

  return <StudyHome studyId={studyId.value} />;
}

/**
 * A study link that is not a real id. Back still opens Studies.
 */
function UnavailableStudy() {
  const onBack = useBackToStudies();

  return (
    <StudyFrame onBack={onBack} title="Study">
      <Text className="text-body text-foreground">
        {STUDIES_MESSAGES.unavailable}
      </Text>
    </StudyFrame>
  );
}

/**
 * Loads one membership and shows its sessions, or explains why it cannot.
 */
function StudyHome({ studyId }: { readonly studyId: string }) {
  const membership = useStudyMembership(studyId);
  const onBack = useBackToStudies();
  const [retryMessage, setRetryMessage] = useState<string | null>(null);

  if (membership.isPending) {
    return (
      <StudyFrame onBack={onBack} title="Study">
        <LoadingMessage message="Loading study…" />
      </StudyFrame>
    );
  }

  if (membership.isError) {
    return (
      <StudyFrame onBack={onBack} title="Study">
        <Text
          accessibilityLiveRegion="polite"
          className="text-body text-foreground"
        >
          {retryMessage ?? STUDIES_MESSAGES.couldNotLoadStudy}
        </Text>
        <Button
          label="Try again"
          onPress={() => {
            setRetryMessage(null);
            membership.refetch().catch(() => {
              setRetryMessage(STUDIES_MESSAGES.couldNotLoadStudy);
            });
          }}
        />
      </StudyFrame>
    );
  }

  const study = membership.data;
  if (study === null || study === undefined) {
    return (
      <StudyFrame onBack={onBack} title="Study">
        <Text className="text-body text-foreground">
          {STUDIES_MESSAGES.unavailable}
        </Text>
      </StudyFrame>
    );
  }

  const leader = isStudyLeader(study.role);

  const helpIds: HintId[] = leader
    ? ["sessions", "newSession", "shareInvite", "editMembers"]
    : ["sessions"];

  return (
    <StudyFrame
      help={<HelpMenu ids={helpIds} />}
      onBack={onBack}
      title={study.name}
    >
      <StudyIntro membership={study} />
      <StudySessions studyId={study.id} />
      {leader ? <NewSession studyId={study.id} /> : null}
      {leader ? (
        <View className="border-t border-line pt-xl">
          <SharedInvite studyId={study.id} />
        </View>
      ) : null}
      <MemberTools
        onLeftStudy={onBack}
        studyId={study.id}
        viewerRole={study.role}
      />
    </StudyFrame>
  );
}

/**
 * Opens Studies, replacing this screen so Back does not return here.
 */
function useBackToStudies(): () => void {
  const router = useRouter();

  return function onBack(): void {
    const href: unknown = STUDIES_PATH;
    router.replace(href as Href);
  };
}

/**
 * Description, when the study has one, and this person's role word.
 */
function StudyIntro({ membership }: { readonly membership: StudyMembership }) {
  return (
    <View className="gap-sm">
      {membership.description ? (
        <Text className="text-body text-foreground">
          {membership.description}
        </Text>
      ) : null}
      <Text className="text-caption text-muted">
        {studiesListRoleLabel(membership.role)}
      </Text>
    </View>
  );
}

/**
 * Sessions this person may open. Members do not receive draft rows.
 *
 * @param props - The study whose sessions to list.
 * @param props.studyId - Study id from the route.
 */
function StudySessions({ studyId }: { readonly studyId: string }) {
  const sessions = useStudySessions(studyId);
  const router = useRouter();
  const [retryMessage, setRetryMessage] = useState<string | null>(null);

  /** Opens one session. */
  function onOpen(sessionId: string): void {
    const href: unknown = sessionPath(studyId, sessionId);
    router.push(href as Href);
  }

  if (sessions.isPending) {
    return <LoadingMessage message="Loading sessions…" />;
  }

  if (sessions.isError) {
    return (
      <View className="gap-sm">
        <Text
          accessibilityLiveRegion="polite"
          className="text-body text-foreground"
        >
          {retryMessage ?? STUDY_SESSION_MESSAGES.couldNotLoad}
        </Text>
        <Button
          label="Try again"
          onPress={() => {
            setRetryMessage(null);
            sessions.refetch().catch(() => {
              setRetryMessage(STUDY_SESSION_MESSAGES.couldNotLoad);
            });
          }}
        />
      </View>
    );
  }

  if (sessions.data.length === 0) {
    return (
      <Text className="text-center text-body text-muted">
        {STUDY_SESSION_MESSAGES.empty}
      </Text>
    );
  }

  return (
    <View className="gap-sm">
      {sessions.data.map((session) => {
        const meeting =
          session.meetingAt === null
            ? null
            : formatMeetingAt(session.meetingAt);
        const draft =
          session.status === "draft" ? STUDY_SESSION_MESSAGES.draft : null;
        const label = [session.title, draft, meeting]
          .filter((part) => part !== null)
          .join(", ");
        return (
          <Pressable
            accessibilityLabel={label}
            accessibilityRole="button"
            className="gap-xs rounded-md border border-line px-md py-md"
            key={session.id}
            onPress={() => {
              onOpen(session.id);
            }}
          >
            <Text className="text-body text-foreground">{session.title}</Text>
            {draft ? (
              <Text className="text-caption text-muted">{draft}</Text>
            ) : null}
            {meeting ? (
              <Text className="text-caption text-muted">{meeting}</Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * The one invitation to add a session. Leaders and admins only.
 *
 * @param props - The study that will own the draft.
 * @param props.studyId - Study id from the route.
 */
function NewSession({ studyId }: { readonly studyId: string }) {
  const router = useRouter();

  /** Opens the draft form. */
  function onNewSession(): void {
    const href: unknown = newSessionPath(studyId);
    router.push(href as Href);
  }

  return (
    <View className="items-center">
      <Button
        label={STUDY_SESSION_MESSAGES.newSession}
        onPress={onNewSession}
      />
    </View>
  );
}

/**
 * Shared invite code. Members never mount this.
 */
function SharedInvite({ studyId }: { readonly studyId: string }) {
  const invite = useSharedInvite(studyId, true);
  const [retryMessage, setRetryMessage] = useState<string | null>(null);

  if (invite.isPending) {
    return <LoadingMessage message="Loading invite…" />;
  }

  if (invite.isError) {
    return (
      <View className="gap-sm">
        <Text
          accessibilityLiveRegion="polite"
          className="text-body text-foreground"
        >
          {retryMessage ?? STUDIES_MESSAGES.couldNotLoadInvite}
        </Text>
        <Button
          label="Try again"
          onPress={() => {
            setRetryMessage(null);
            invite.refetch().catch(() => {
              setRetryMessage(STUDIES_MESSAGES.couldNotLoadInvite);
            });
          }}
        />
      </View>
    );
  }

  if (!invite.data) {
    return (
      <Text className="text-body text-foreground">
        This study has no shared invite.
      </Text>
    );
  }

  return (
    <View className="items-center gap-sm">
      <Text className="text-passage text-foreground">Invite code</Text>
      <View className="rounded-md border border-line px-md py-md">
        <Text className="text-passage text-foreground" selectable>
          {invite.data}
        </Text>
      </View>
    </View>
  );
}

/**
 * Shared chrome for the study home: Back, Help, the title, then the page body.
 */
function StudyFrame({
  title,
  onBack,
  help,
  children,
}: {
  readonly title: string;
  readonly onBack: () => void;
  /** Help for this screen. Omitted while the study is still loading. */
  readonly help?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScreenHeader help={help} onBack={onBack} title={title} />
      <ScrollView className="flex-1">
        <View className="w-full max-w-xl self-center gap-xl px-lg py-lg">
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
