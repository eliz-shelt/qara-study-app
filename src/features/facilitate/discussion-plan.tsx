import { useState } from "react";
import { Text, View } from "react-native";

import { Button } from "../../components/button";
import { Checkbox } from "../../components/checkbox";
import { DiscussionPlanBody } from "./discussion-plan-body";
import { downloadDiscussionPlanPdf } from "./discussion-plan-pdf";
import {
  DISCUSSION_PLAN_MESSAGES,
  discussionPlanActionLabel,
} from "./model/discussion-plan";
import { useDiscussionPlan } from "./queries";

/**
 * The leader's draft control. A saved draft is shared by every leader of the
 * study and is shown without calling the model again. The evidence above
 * this control stays on screen.
 *
 * @param props - The session being reviewed.
 * @param props.studyId - Study that owns the session.
 * @param props.sessionId - Published session.
 */
export function DiscussionPlan({
  studyId,
  sessionId,
}: {
  readonly studyId: string;
  readonly sessionId: string;
}) {
  const plan = useDiscussionPlan(studyId, sessionId);
  const [downloading, setDownloading] = useState(false);
  const [pdfFailed, setPdfFailed] = useState(false);
  const [showPrinciples, setShowPrinciples] = useState(false);
  const hasDraft = plan.draft !== null || plan.loadFailed;

  if (!plan.ready) {
    return null;
  }

  return (
    <View className="gap-sm">
      <Checkbox
        checked={showPrinciples}
        disabled={plan.pending}
        label={DISCUSSION_PLAN_MESSAGES.showPrinciples}
        onChange={setShowPrinciples}
      />
      <Button
        disabled={plan.pending || downloading}
        label={discussionPlanActionLabel(hasDraft, plan.pending)}
        onPress={() => {
          setPdfFailed(false);
          plan.generate(showPrinciples);
        }}
      />
      {plan.loadFailed ? (
        <Text
          accessibilityLiveRegion="polite"
          className="text-body text-foreground"
        >
          {DISCUSSION_PLAN_MESSAGES.couldNotLoad}
        </Text>
      ) : null}
      {plan.failure ? (
        <Text
          accessibilityLiveRegion="polite"
          className="text-body text-foreground"
        >
          {plan.failure}
        </Text>
      ) : null}
      {plan.draft ? (
        <View className="gap-sm">
          <Button
            disabled={plan.pending || downloading}
            label={
              downloading
                ? DISCUSSION_PLAN_MESSAGES.preparingPdf
                : DISCUSSION_PLAN_MESSAGES.download
            }
            onPress={() => {
              const draft = plan.draft;
              if (draft === null) {
                return;
              }
              setDownloading(true);
              setPdfFailed(false);
              void downloadDiscussionPlanPdf(draft).then(
                (opened) => {
                  setDownloading(false);
                  setPdfFailed(!opened);
                },
                () => {
                  setDownloading(false);
                  setPdfFailed(true);
                },
              );
            }}
          />
          {pdfFailed ? (
            <Text
              accessibilityLiveRegion="polite"
              className="text-body text-foreground"
            >
              {DISCUSSION_PLAN_MESSAGES.pdfFailed}
            </Text>
          ) : null}
          {plan.saveFailed ? (
            <Text className="text-body text-foreground">
              {DISCUSSION_PLAN_MESSAGES.saveFailed}
            </Text>
          ) : null}
          <Text className="text-body text-foreground">
            {DISCUSSION_PLAN_MESSAGES.draftLabel}
          </Text>
          <DiscussionPlanBody markdown={plan.draft} />
        </View>
      ) : null}
    </View>
  );
}
