import { Link, useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useState, type ReactNode } from "react";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../../../../src/components/button";
import { ComingSoonScreen } from "../../../../src/components/coming-soon-screen";
import { ScreenHeader } from "../../../../src/components/screen-header";
import { joinReturnPath } from "../../../../src/features/auth/model/session-gate";
import {
  formatMeetingAt,
  newSessionPath,
  STUDY_SESSION_MESSAGES,
} from "../../../../src/features/sessions/model/study-sessions";
import { sessionPath } from "../../../../src/features/sessions/model/session-reader";
import { useStudySessions } from "../../../../src/features/sessions/queries";
import { MemberTools } from "../../../../src/features/studies/member-tools";
import { readUuidParam } from "../../../../src/lib/route-params";
import {
  isStudyLeader,
  STUDIES_MESSAGES,
  STUDIES_PATH,
  studyRoleLabel,
} from "../../../../src/features/studies/model/study-membership";
import type { StudyMembership } from "../../../../src/features/studies/model/study-membership";
import {
  useSharedInvite,
  useStudyMembership,
} from "../../../../src/features/studies/queries";

/**
 * Study home at `/studies/[studyId]`. Shows the name, description, role, and
 * the member tools that role allows.
 */
export default function StudyScreen() {
  const params = useLocalSearchParams<{ studyId: string }>();
  const studyId = readUuidParam(params.studyId);

  if (!studyId.ok) {
    return (
      <ComingSoonScreen
        title="Study"
        message="This page needs a valid study."
      />
    );
  }

  return <StudyHome studyId={studyId.value} />;
}

/**
 * Loads one membership and shows it, or explains why it cannot be shown.
 */
function StudyHome({ studyId }: { readonly studyId: string }) {
  const membership = useStudyMembership(studyId);
  const router = useRouter();
  const [retryMessage, setRetryMessage] = useState<string | null>(null);

  /** Returns to the studies list. */
  function onBack(): void {
    const href: unknown = STUDIES_PATH;
    router.replace(href as Href);
  }

  if (membership.isPending) {
    return (
      <StudyFrame onBack={onBack} title="Study">
        <Text className="text-body text-muted">Loading study…</Text>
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

  return (
    <StudyFrame onBack={onBack} title={study.name}>
      <StudyDetails membership={study} />
      <StudySessions
        onNewSession={() => {
          const href: unknown = newSessionPath(study.id);
          router.push(href as Href);
        }}
        showNewSession={isStudyLeader(study.role)}
        studyId={study.id}
      />
      <MemberTools
        onLeftStudy={onBack}
        studyId={study.id}
        viewerRole={study.role}
      />
    </StudyFrame>
  );
}

/**
 * Name, description, the signed-in person's role, and, for leaders, the
 * shared invite.
 */
function StudyDetails({
  membership,
}: {
  readonly membership: StudyMembership;
}) {
  return (
    <View className="gap-sm">
      {membership.description ? (
        <Text className="text-body text-foreground">
          {membership.description}
        </Text>
      ) : null}
      <Text className="text-body text-muted">
        Your role: {studyRoleLabel(membership.role)}
      </Text>
      {isStudyLeader(membership.role) ? (
        <SharedInvite studyId={membership.id} />
      ) : null}
    </View>
  );
}

/**
 * Shared invite code and `/join/<code>` link. Members never mount this.
 */
function SharedInvite({ studyId }: { readonly studyId: string }) {
  const invite = useSharedInvite(studyId, true);
  const [retryMessage, setRetryMessage] = useState<string | null>(null);

  if (invite.isPending) {
    return <Text className="text-body text-muted">Loading invite…</Text>;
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

  const href: unknown = joinReturnPath(invite.data);

  return (
    <View className="gap-xs">
      <Text className="text-body text-foreground">Invite code</Text>
      <Text className="text-body text-foreground" selectable>
        {invite.data}
      </Text>
      <Link href={href as Href}>
        <Text className="text-body text-accent">
          {joinReturnPath(invite.data)}
        </Text>
      </Link>
    </View>
  );
}

/**
 * Sessions this person may read, plus a way for leaders to author a draft.
 * Members do not receive draft rows from the database.
 *
 * @param props - The study and whether this person can author.
 * @param props.studyId - Study whose sessions to list.
 * @param props.showNewSession - True for a leader or admin.
 * @param props.onNewSession - Opens the draft form.
 */
function StudySessions({
  studyId,
  showNewSession,
  onNewSession,
}: {
  readonly studyId: string;
  readonly showNewSession: boolean;
  readonly onNewSession: () => void;
}) {
  const sessions = useStudySessions(studyId);
  const [retryMessage, setRetryMessage] = useState<string | null>(null);

  return (
    <View className="gap-sm">
      <Text className="text-body text-foreground">Sessions</Text>
      {showNewSession ? (
        <Button label="New session" onPress={onNewSession} />
      ) : null}
      {sessions.isPending ? (
        <Text className="text-body text-muted">Loading sessions…</Text>
      ) : null}
      {sessions.isError ? (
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
      ) : null}
      {sessions.isSuccess && sessions.data.length === 0 ? (
        <Text className="text-body text-muted">
          {STUDY_SESSION_MESSAGES.empty}
        </Text>
      ) : null}
      {sessions.isSuccess
        ? sessions.data.map((session) => {
            const meeting =
              session.meetingAt === null
                ? null
                : formatMeetingAt(session.meetingAt);
            const href: unknown = sessionPath(studyId, session.id);
            return (
              <View className="gap-xs" key={session.id}>
                <Link href={href as Href}>
                  <Text className="text-body text-accent">{session.title}</Text>
                </Link>
                {session.status === "draft" ? (
                  <Text className="text-caption text-muted">
                    {STUDY_SESSION_MESSAGES.draft}
                  </Text>
                ) : null}
                {meeting ? (
                  <Text className="text-caption text-muted">{meeting}</Text>
                ) : null}
              </View>
            );
          })
        : null}
    </View>
  );
}

/**
 * Shared chrome for the study home: a way back, then the page body.
 */
function StudyFrame({
  title,
  onBack,
  children,
}: {
  readonly title: string;
  readonly onBack: () => void;
  readonly children: ReactNode;
}) {
  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScreenHeader title={title} />
      <ScrollView className="flex-1">
        <View className="w-full max-w-xl self-center gap-md px-lg py-lg">
          <Button label="Studies" onPress={onBack} />
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
