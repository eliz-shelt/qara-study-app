import { useRouter, type Href } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../../../src/components/button";
import { LoadingMessage } from "../../../src/components/loading-message";
import { ScreenHeader } from "../../../src/components/screen-header";
import { TextField } from "../../../src/components/text-field";
import { HelpMenu } from "../../../src/features/guides/help-menu";
import type { HintId } from "../../../src/features/guides/model/guides";
import { joinReturnPath } from "../../../src/features/auth/model/session-gate";
import { canCreateStudy } from "../../../src/features/studies/model/create-study";
import { parseInviteCode } from "../../../src/features/studies/model/join-study";
import {
  CREATE_STUDY_PATH,
  STUDIES_MESSAGES,
  studiesListRoleLabel,
  studyPath,
} from "../../../src/features/studies/model/study-membership";
import type { StudyMembership } from "../../../src/features/studies/model/study-membership";
import {
  useOwnBirthdate,
  useStudyMemberships,
} from "../../../src/features/studies/queries";

/**
 * Studies home at `/studies`. The list is the body. Create and Join sit apart
 * from it. Teens do not see Create. Sign out lives on Profile.
 * The signed-in profile is not loaded here, so this screen does not show a name.
 */
export default function StudiesScreen() {
  const memberships = useStudyMemberships();
  const birthdate = useOwnBirthdate();
  const router = useRouter();
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const showCreate = birthdate.isSuccess && canCreateStudy(birthdate.data);
  const helpIds: HintId[] = showCreate
    ? ["createStudy", "inviteCode", "leadersAndAdmins"]
    : ["inviteCode", "leadersAndAdmins"];

  /** Opens the create form. The control is hidden unless the person is an adult. */
  function onCreate(): void {
    const href: unknown = CREATE_STUDY_PATH;
    router.push(href as Href);
  }

  /** Opens one study. */
  function onOpen(studyId: string): void {
    const href: unknown = studyPath(studyId);
    router.push(href as Href);
  }

  /** Asks again whether this person may create a study. */
  function onRetryAge(): void {
    setFormMessage(null);
    birthdate.refetch().catch(() => {
      setFormMessage(STUDIES_MESSAGES.couldNotCheckAge);
    });
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScreenHeader help={<HelpMenu ids={helpIds} />} title="Studies" />
      <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
        <View className="w-full max-w-xl self-center gap-xl px-lg py-lg">
          {birthdate.isError ? (
            <View className="gap-sm">
              <Text
                accessibilityLiveRegion="polite"
                className="text-body text-foreground"
              >
                {STUDIES_MESSAGES.couldNotCheckAge}
              </Text>
              <Button label="Try again" onPress={onRetryAge} />
            </View>
          ) : null}
          <MembershipList
            isError={memberships.isError}
            isPending={memberships.isPending}
            memberships={memberships.data}
            onOpen={onOpen}
            onRetry={() => {
              memberships.refetch().catch(() => {
                setFormMessage(STUDIES_MESSAGES.couldNotLoad);
              });
            }}
          />
          {showCreate ? (
            <View className="mt-xl items-center border-t border-line pt-xl">
              <Button label={STUDIES_MESSAGES.create} onPress={onCreate} />
            </View>
          ) : null}
          <View className="mt-xl gap-xl border-t border-line pt-xl">
            <JoinByCode />
          </View>
          {formMessage ? (
            <Text
              accessibilityLiveRegion="polite"
              className="text-body text-foreground"
            >
              {formMessage}
            </Text>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/**
 * Code field that opens `/join/[code]`. The join screen checks the code.
 */
function JoinByCode() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  /** Opens the invite screen when the code has the right format. */
  function onJoin(): void {
    const parsed = parseInviteCode(code);
    if (!parsed.ok) {
      setError(parsed.message);
      return;
    }
    const href: unknown = joinReturnPath(parsed.code);
    router.push(href as Href);
  }

  return (
    <View className="w-full gap-sm">
      <TextField
        autoCapitalize="characters"
        error={error ?? undefined}
        label="Invite code"
        onChangeText={(value) => {
          setCode(value);
          setError(null);
        }}
        onSubmitEditing={onJoin}
        returnKeyType="go"
        value={code}
      />
      <View className="items-center">
        <Button label={STUDIES_MESSAGES.join} onPress={onJoin} />
      </View>
    </View>
  );
}

/**
 * The membership list, its empty state, or a load failure.
 */
function MembershipList({
  isPending,
  isError,
  memberships,
  onOpen,
  onRetry,
}: {
  readonly isPending: boolean;
  readonly isError: boolean;
  readonly memberships: readonly StudyMembership[] | undefined;
  readonly onOpen: (studyId: string) => void;
  readonly onRetry: () => void;
}) {
  if (isPending) {
    return <LoadingMessage message="Loading studies…" />;
  }

  if (isError || memberships === undefined) {
    return (
      <View className="gap-sm">
        <Text
          accessibilityLiveRegion="polite"
          className="text-body text-foreground"
        >
          {STUDIES_MESSAGES.couldNotLoad}
        </Text>
        <Button label="Try again" onPress={onRetry} />
      </View>
    );
  }

  if (memberships.length === 0) {
    return (
      <Text className="text-center text-body text-muted">
        {STUDIES_MESSAGES.empty}
      </Text>
    );
  }

  return (
    <View className="gap-sm">
      {memberships.map((membership) => {
        const roleLabel = studiesListRoleLabel(membership.role);
        return (
          <Pressable
            accessibilityLabel={`${membership.name}, ${roleLabel}`}
            accessibilityRole="button"
            className="gap-xs rounded-md border border-line px-md py-md"
            key={membership.id}
            onPress={() => {
              onOpen(membership.id);
            }}
          >
            <Text className="text-body text-foreground">{membership.name}</Text>
            <Text className="text-caption text-muted">{roleLabel}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
