import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Button } from "../../components/button";
import { LoadingMessage } from "../../components/loading-message";
import type { ButtonTone } from "../../components/button";
import { ExportParticipationButton } from "../participation/export-participation-button";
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
import type {
  RoleChange,
  RoleChangeKind,
  StudyMember,
} from "./model/study-roles";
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
 * delete controls. Leaders see the lists. The last controls sit below extra
 * space and use magenta, because they end access to the study.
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
    <View className="gap-xl">
      {formMessage ? (
        <Text
          accessibilityLiveRegion="polite"
          className="text-body text-foreground"
        >
          {formMessage}
        </Text>
      ) : null}
      {canManageMembers(viewerRole) ? (
        <View className="gap-xl border-t border-line pt-xl">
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
        </View>
      ) : null}
      <View className="mt-xl gap-sm border-t border-line pt-xl">
        {selfActionsFor(viewerRole).map((kind) => (
          <ChangeButton
            disabled={isSubmitting}
            key={kind}
            kind={kind}
            onConfirm={() => runChange({ kind, studyId })}
            tone="magenta"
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
 * Everyone in the study. Role changes stay hidden until that role is opened.
 */
function MemberList({
  studyId,
  viewerRole,
  disabled,
  onChange,
}: ListProps & { readonly viewerRole: StudyRole }) {
  const members = useStudyMembers(studyId);
  const [openUserId, setOpenUserId] = useState<string | null>(null);

  /** Opens one person's role actions, or closes them when they are already open. */
  function onToggle(userId: string): void {
    setOpenUserId((current) => (current === userId ? null : userId));
  }

  if (members.isPending) {
    return <LoadingMessage message="Loading members…" />;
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
      <Text
        accessibilityRole="header"
        className="text-center text-passage text-foreground"
      >
        Members
      </Text>
      <ExportParticipationButton studyId={studyId} />
      <View className="flex-row gap-md border-b border-line pb-sm">
        <Text className="flex-1 text-caption text-muted">Username</Text>
        <Text className="flex-1 text-caption text-muted">Role</Text>
      </View>
      {members.data.map((member) => (
        <MemberRow
          disabled={disabled}
          isOpen={openUserId === member.userId}
          key={member.userId}
          member={member}
          onChange={onChange}
          onToggle={onToggle}
          studyId={studyId}
          viewerRole={viewerRole}
        />
      ))}
    </View>
  );
}

/**
 * One member row. The role is a link only when this viewer can change it.
 */
function MemberRow({
  studyId,
  viewerRole,
  member,
  disabled,
  isOpen,
  onToggle,
  onChange,
}: {
  readonly studyId: string;
  readonly viewerRole: StudyRole;
  readonly member: StudyMember;
  readonly disabled: boolean;
  readonly isOpen: boolean;
  readonly onToggle: (userId: string) => void;
  readonly onChange: (change: RoleChange) => void;
}) {
  const actions = memberActionsFor(viewerRole, member);
  const roleLabel = studyRoleLabel(member.role);

  return (
    <View className="gap-sm border-b border-line py-sm">
      <View className="flex-row items-center gap-md">
        <Text className="flex-1 text-body text-foreground">
          {member.displayName}
          {member.isSelf ? " (you)" : ""}
        </Text>
        {actions.length > 0 ? (
          <Pressable
            accessibilityRole="link"
            accessibilityState={{ expanded: isOpen }}
            className="flex-1 justify-center py-md"
            onPress={() => {
              onToggle(member.userId);
            }}
          >
            <Text className="text-body text-accent">{roleLabel}</Text>
          </Pressable>
        ) : (
          <Text className="flex-1 text-body text-foreground">{roleLabel}</Text>
        )}
      </View>
      {isOpen
        ? actions.map((kind) => (
            <ChangeButton
              disabled={disabled}
              key={kind}
              kind={kind}
              onConfirm={() =>
                onChange({ kind, studyId, userId: member.userId })
              }
            />
          ))
        : null}
    </View>
  );
}

/**
 * People a leader removed, each with Allow rejoin.
 */
function RemovedList({ studyId, disabled, onChange }: ListProps) {
  const removals = useStudyRemovals(studyId, true);

  if (removals.isPending) {
    return <LoadingMessage message="Loading removed members…" />;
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
      <Text
        accessibilityRole="header"
        className="text-center text-body text-foreground"
      >
        Removed
      </Text>
      {removals.data.length === 0 ? (
        <Text className="text-center text-body text-muted">
          No one has been removed.
        </Text>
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
  tone = "accent",
}: {
  readonly kind: RoleChangeKind;
  readonly disabled: boolean;
  readonly onConfirm: () => void;
  readonly tone?: ButtonTone;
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
        tone={tone}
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
        tone={tone}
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
