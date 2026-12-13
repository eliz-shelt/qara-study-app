import {
  Redirect,
  useLocalSearchParams,
  useRouter,
  type Href,
} from "expo-router";
import { type ReactNode } from "react";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../../../../../../src/components/button";
import { LoadingMessage } from "../../../../../../src/components/loading-message";
import { ComingSoonScreen } from "../../../../../../src/components/coming-soon-screen";
import { ScreenHeader } from "../../../../../../src/components/screen-header";
import { DiscussionPlan } from "../../../../../../src/features/facilitate/discussion-plan";
import { FacilitationView } from "../../../../../../src/features/facilitate/facilitation-view";
import { canDraftDiscussionPlan } from "../../../../../../src/features/facilitate/model/discussion-plan";
import { FacilitationRequestError } from "../../../../../../src/features/facilitate/model/facilitation-error";
import {
  canOpenFacilitation,
  describeFacilitation,
  FACILITATION_MESSAGES,
} from "../../../../../../src/features/facilitate/model/facilitation-summary";
import { useFacilitationSummary } from "../../../../../../src/features/facilitate/queries";
import { GuideDemo } from "../../../../../../src/features/guides/guide-demo";
import { HelpMenu } from "../../../../../../src/features/guides/help-menu";
import { guideSteps } from "../../../../../../src/features/guides/model/guides";
import type { HintId } from "../../../../../../src/features/guides/model/guides";
import { useSeenGuidesState } from "../../../../../../src/features/guides/seen-guides";
import { useSessionDiscussion } from "../../../../../../src/features/interaction/queries";
import { sessionPath } from "../../../../../../src/features/sessions/model/session-reader";
import { useSession } from "../../../../../../src/features/sessions/queries";
import {
  STUDIES_MESSAGES,
  studyPath,
} from "../../../../../../src/features/studies/model/study-membership";
import type { StudyRole } from "../../../../../../src/features/studies/model/study-membership";
import { useStudyMembership } from "../../../../../../src/features/studies/queries";
import { readUuidParam } from "../../../../../../src/lib/route-params";

/**
 * Leader facilitation at `/studies/[studyId]/sessions/[sessionId]/facilitate`.
 * Members are sent back to the session and this screen does not call the summary.
 */
export default function FacilitateScreen() {
  const params = useLocalSearchParams<{
    studyId: string;
    sessionId: string;
  }>();
  const studyId = readUuidParam(params.studyId);
  const sessionId = readUuidParam(params.sessionId);

  if (!studyId.ok) {
    return (
      <ComingSoonScreen
        title="Facilitate"
        message="This page needs a valid study."
      />
    );
  }

  if (!sessionId.ok) {
    return (
      <ComingSoonScreen
        title="Facilitate"
        message="This page needs a valid session."
      />
    );
  }

  return <FacilitateGate sessionId={sessionId.value} studyId={studyId.value} />;
}

/**
 * Loads the caller's role. Only a leader reaches the summary.
 *
 * @param props - Route ids.
 * @param props.studyId - Study named in the route.
 * @param props.sessionId - Session to review.
 */
function FacilitateGate({
  studyId,
  sessionId,
}: {
  readonly studyId: string;
  readonly sessionId: string;
}) {
  const membership = useStudyMembership(studyId);
  const onBack = useBackToSession(studyId, sessionId);

  if (membership.isPending) {
    return (
      <FacilitateFrame onBack={onBack}>
        <LoadingMessage message="Loading study…" />
      </FacilitateFrame>
    );
  }

  if (membership.isError) {
    return (
      <FacilitateFrame onBack={onBack}>
        <Text className="text-body text-foreground">
          {STUDIES_MESSAGES.couldNotLoadStudy}
        </Text>
      </FacilitateFrame>
    );
  }

  if (membership.data === null || membership.data === undefined) {
    const href: unknown = studyPath(studyId);
    return <Redirect href={href as Href} />;
  }

  if (!canOpenFacilitation(membership.data.role)) {
    const href: unknown = sessionPath(studyId, sessionId);
    return <Redirect href={href as Href} />;
  }

  return (
    <FacilitateBody
      onBack={onBack}
      role={membership.data.role}
      sessionId={sessionId}
      studyId={studyId}
    />
  );
}

/**
 * Renders the summary for a leader. This component is the only caller.
 * The draft button is shown only for a published session.
 *
 * @param props - Session and the way back.
 * @param props.studyId - Study that owns the session.
 * @param props.sessionId - Session to review.
 * @param props.role - The caller's role. A member never reaches this component.
 * @param props.onBack - Returns to the session.
 */
function FacilitateBody({
  studyId,
  sessionId,
  role,
  onBack,
}: {
  readonly studyId: string;
  readonly sessionId: string;
  readonly role: StudyRole;
  readonly onBack: () => void;
}) {
  const summary = useFacilitationSummary(sessionId, true);
  const discussion = useSessionDiscussion(sessionId, summary.isSuccess);
  const session = useSession(studyId, sessionId);
  const guides = useSeenGuidesState();

  if (summary.isPending) {
    return (
      <FacilitateFrame onBack={onBack}>
        <LoadingMessage message="Loading facilitation…" />
      </FacilitateFrame>
    );
  }

  if (summary.isError) {
    const message =
      summary.error instanceof FacilitationRequestError
        ? summary.error.message
        : FACILITATION_MESSAGES.couldNotLoad;
    return (
      <FacilitateFrame onBack={onBack}>
        <Text className="text-body text-foreground">{message}</Text>
        <Button
          label="Try again"
          onPress={() => {
            summary.refetch().catch(() => {
              // The query records the failure, and this screen shows summary.error.
            });
          }}
        />
      </FacilitateFrame>
    );
  }

  if (discussion.isPending) {
    return (
      <FacilitateFrame onBack={onBack}>
        <LoadingMessage message="Loading facilitation…" />
      </FacilitateFrame>
    );
  }

  const replies = discussion.isSuccess
    ? discussion.data.replies.map((reply) => ({
        postId: reply.postId,
        deleted: reply.deleted,
      }))
    : null;
  const copy = describeFacilitation(summary.data, replies);
  const canDraft =
    session.isSuccess && canDraftDiscussionPlan(role, session.data.status);

  return (
    <FacilitateFrame
      help={<HelpMenu ids={discussionHelpIds(canDraft)} />}
      onBack={onBack}
    >
      <FacilitationView copy={copy} />
      {canDraft ? (
        <DiscussionPlan sessionId={sessionId} studyId={studyId} />
      ) : null}
      {guides.shouldShow("prepare-discussion") ? (
        <GuideDemo
          onDone={() => {
            guides.dismiss("prepare-discussion");
          }}
          steps={guideSteps("prepare-discussion")}
        />
      ) : null}
    </FacilitateFrame>
  );
}

/**
 * Help on Prepare discussion. The draft entry appears only when a draft can be requested.
 *
 * @param canDraft - True when this leader can request a discussion plan.
 * @returns Menu entries for this screen.
 */
function discussionHelpIds(canDraft: boolean): readonly HintId[] {
  if (canDraft) {
    return ["discussionGroups", "discussionDraft"];
  }
  return ["discussionGroups"];
}

/**
 * Returns to the session reader.
 *
 * @param studyId - Study that owns the session.
 * @param sessionId - Session the leader came from.
 * @returns A handler that replaces this screen with the reader.
 */
function useBackToSession(studyId: string, sessionId: string): () => void {
  const router = useRouter();
  return () => {
    const href: unknown = sessionPath(studyId, sessionId);
    router.replace(href as Href);
  };
}

/**
 * Shared chrome: a way back to the session, then the page body.
 *
 * @param props - Back handler and body.
 * @param props.onBack - Returns to the session.
 * @param props.help - Help for this screen, at the top right.
 * @param props.children - Screen content.
 */
function FacilitateFrame({
  onBack,
  help,
  children,
}: {
  readonly onBack: () => void;
  readonly help?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScreenHeader help={help} title="Facilitate" />
      <ScrollView className="flex-1">
        <View className="w-full max-w-xl self-center gap-md px-lg py-lg">
          <Button
            label={FACILITATION_MESSAGES.backToSession}
            onPress={onBack}
          />
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
