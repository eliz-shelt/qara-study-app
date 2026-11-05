import { useState } from "react";
import { Text, View } from "react-native";

import { Button } from "../../components/button";
import { StudiesRequestError } from "./model/studies-error";
import { studyRoleLabel } from "./model/study-membership";
import type { StudyRole } from "./model/study-membership";
import {
  canManageMembers,
  memberActionsFor,
  ROLE_CHANGE_LABELS,
  ROLE_MESSAGES,
  roleChangeLeavesStudy,
  roleChangeNeedsConfirmation,
  selfActionsFor,
} from "./model/study-roles";
import type { RoleChange, RoleChangeKind } from "./model/study-roles";
import {
  useChangeStudyRole,
  useStudyMembers,
  useStudyRemovals,
} from "./queries";

/**
 * Props for {@link MemberTools}.
 */
export type MemberToolsProps = {
  /** Study being managed. */
  readonly studyId: string;
  /** The signed-in person's role, which decides the tools shown. */
  readonly viewerRole: StudyRole;
  /** Called after the person leaves or deletes the study. */
  readonly onLeftStudy: () => void;
};

/**
 * Member list, removed list, and the viewer's own leave, step-down, and
 * delete controls. Leaders see the lists; everyone can leave.
 */
export function MemberTools({
  studyId,
  viewerRole,
  onLeftStudy,
}: MemberToolsProps) {
  const { isSubmitting, submit } = useChangeStudyRole();
  const [formMessage, setFormMessage] = useState<string | null>(null);

  /** Applies a change and reports a refusal on screen. */
  function runChange(change: RoleChange): void {
    if (isSubmitting) {
      return;
    }
    setFormMessage(null);
    submit(change)
      .then((result) => {
        if (!result.ok) {
          setFormMessage(result.formMessage);
          return;
        }
        if (roleChangeLeavesStudy(change.kind)) {
          onLeftStudy();
        }
      })
      .catch((error: unknown) => {
        setFormMessage(
          error instanceof StudiesRequestError
            ? error.message
            : ROLE_MESSAGES.couldNotUpdate,
        );
      });
  }

  return (
    <View className="gap-lg">
      {formMessage ? (
        <Text
          accessibilityLiveRegion="polite"
          className="text-body text-foreground"
        >
          {formMessage}
        </Text>
      ) : null}
      {canManageMembers(viewerRole) ? (
        <>
          <MemberList
            disabled={isSubmitting}
            onChange={runChange}
            studyId={studyId}
            viewerRole={viewerRole}
          />
          <RemovedList
            disabled={isSubmitting}
            onChange={runChange}
            studyId={studyId}
          />
        </>
      ) : null}
      <View className="gap-sm">
        {selfActionsFor(viewerRole).map((kind) => (
          <ChangeButton
            disabled={isSubmitting}
            key={kind}
            kind={kind}
            onConfirm={() => runChange({ kind, studyId })}
          />
        ))}
      </View>
    </View>
  );
}

/**
 * Props shared by the two lists.
 */
type ListProps = {
  /** Study being managed. */
  readonly studyId: string;
  /** True while another change is in flight. */
  readonly disabled: boolean;
  /** Applies a change. */
  readonly onChange: (change: RoleChange) => void;
};

/**
 * Everyone in the study with the actions the viewer may take on each person.
 */
function MemberList({
  studyId,
  viewerRole,
  disabled,
  onChange,
}: ListProps & { readonly viewerRole: StudyRole }) {
  const members = useStudyMembers(studyId);

  if (members.isPending) {
    return <Text className="text-body text-muted">Loading members…</Text>;
  }
  if (members.isError) {
    return (
      <LoadFailed
        message={ROLE_MESSAGES.couldNotLoadMembers}
        onRetry={() => members.refetch()}
      />
    );
  }

  return (
    <View className="gap-sm">
      <Text className="text-body text-foreground">Members</Text>
      {members.data.map((member) => (
        <View className="gap-xs" key={member.userId}>
          <Text className="text-body text-foreground">
            {member.displayName}
            {member.isSelf ? " (you)" : ""} · {studyRoleLabel(member.role)}
          </Text>
          {memberActionsFor(viewerRole, member).map((kind) => (
            <ChangeButton
              disabled={disabled}
              key={kind}
              kind={kind}
              onConfirm={() =>
                onChange({ kind, studyId, userId: member.userId })
              }
            />
          ))}
        </View>
      ))}
    </View>
  );
}

/**
 * People a leader removed, each with Allow rejoin.
 */
function RemovedList({ studyId, disabled, onChange }: ListProps) {
  const removals = useStudyRemovals(studyId, true);

  if (removals.isPending) {
    return (
      <Text className="text-body text-muted">Loading removed members…</Text>
    );
  }
  if (removals.isError) {
    return (
      <LoadFailed
        message={ROLE_MESSAGES.couldNotLoadRemovals}
        onRetry={() => removals.refetch()}
      />
    );
  }

  return (
    <View className="gap-sm">
      <Text className="text-body text-foreground">Removed</Text>
      {removals.data.length === 0 ? (
        <Text className="text-body text-muted">No one has been removed.</Text>
      ) : null}
      {removals.data.map((removed) => (
        <View className="gap-xs" key={removed.userId}>
          <Text className="text-body text-foreground">
            {removed.displayName}
          </Text>
          <ChangeButton
            disabled={disabled}
            kind="allowRejoin"
            onConfirm={() =>
              onChange({
                kind: "allowRejoin",
                studyId,
                userId: removed.userId,
              })
            }
          />
        </View>
      ))}
    </View>
  );
}

/**
 * A change button. Changes the person cannot undo ask once more first.
 */
function ChangeButton({
  kind,
  disabled,
  onConfirm,
}: {
  readonly kind: RoleChangeKind;
  readonly disabled: boolean;
  readonly onConfirm: () => void;
}) {
  const [isConfirming, setIsConfirming] = useState(false);
  const label = ROLE_CHANGE_LABELS[kind];

  if (!isConfirming) {
    return (
      <Button
        disabled={disabled}
        label={label}
        onPress={() => {
          if (roleChangeNeedsConfirmation(kind)) {
            setIsConfirming(true);
            return;
          }
          onConfirm();
        }}
      />
    );
  }

  return (
    <View className="gap-xs">
      <Text className="text-body text-foreground">{label}?</Text>
      <Button
        disabled={disabled}
        label="Yes"
        onPress={() => {
          setIsConfirming(false);
          onConfirm();
        }}
      />
      <Button label="Cancel" onPress={() => setIsConfirming(false)} />
    </View>
  );
}

/**
 * A failed load with a retry button.
 */
function LoadFailed({
  message,
  onRetry,
}: {
  readonly message: string;
  readonly onRetry: () => Promise<unknown>;
}) {
  const [retryMessage, setRetryMessage] = useState<string | null>(null);

  return (
    <View className="gap-sm">
      <Text
        accessibilityLiveRegion="polite"
        className="text-body text-foreground"
      >
        {retryMessage ?? message}
      </Text>
      <Button
        label="Try again"
        onPress={() => {
          setRetryMessage(null);
          onRetry().catch((error: unknown) => {
            setRetryMessage(
              error instanceof StudiesRequestError ? error.message : message,
            );
          });
        }}
      />
    </View>
  );
}
