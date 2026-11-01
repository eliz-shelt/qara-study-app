import { useRouter, type Href } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../../../src/components/button";
import { TextField } from "../../../src/components/text-field";
import { joinReturnPath } from "../../../src/features/auth/model/session-gate";
import { SIGN_OUT_MESSAGES } from "../../../src/features/auth/model/sign-out";
import { useSignOut } from "../../../src/features/auth/queries";
import { useSignedInEmail } from "../../../src/features/auth/use-signed-in-email";
import { canCreateStudy } from "../../../src/features/studies/model/create-study";
import { parseInviteCode } from "../../../src/features/studies/model/join-study";
import {
  CREATE_STUDY_PATH,
  STUDIES_MESSAGES,
  studyPath,
  studyRoleLabel,
} from "../../../src/features/studies/model/study-membership";
import type { StudyMembership } from "../../../src/features/studies/model/study-membership";
import {
  useOwnBirthdate,
  useStudyMemberships,
} from "../../../src/features/studies/queries";

/**
 * Studies list at `/studies`. Adults can open the create form. Teens cannot.
 */
export default function StudiesScreen() {
  const email = useSignedInEmail();
  const { isSubmitting, submit } = useSignOut();
  const memberships = useStudyMemberships();
  const birthdate = useOwnBirthdate();
  const router = useRouter();
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const showCreate = birthdate.isSuccess && canCreateStudy(birthdate.data);

  /** Ends the session. A failure stays on this screen. */
  function onSignOut(): void {
    setFormMessage(null);
    submit().catch(() => {
      setFormMessage(SIGN_OUT_MESSAGES.couldNotSignOut);
    });
  }

  /** Opens the create form. The button is hidden unless the person is an adult. */
  function onCreate(): void {
    const href: unknown = CREATE_STUDY_PATH;
    router.push(href as Href);
  }

  /** Opens one study. */
  function onOpen(studyId: string): void {
    const href: unknown = studyPath(studyId);
    router.push(href as Href);
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
        <View className="w-full max-w-xl self-center gap-md px-lg py-lg">
          <Text className="text-display text-foreground">Studies</Text>
          {email ? (
            <Text className="text-caption text-muted">
              Signed in as {email}
            </Text>
          ) : null}
          {showCreate ? (
            <Button label="Create Study" onPress={onCreate} />
          ) : null}
          <JoinByCode />
          {birthdate.isError ? (
            <Text
              accessibilityLiveRegion="polite"
              className="text-body text-foreground"
            >
              {STUDIES_MESSAGES.couldNotCheckAge}
            </Text>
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
          {formMessage ? (
            <Text
              accessibilityLiveRegion="polite"
              className="text-body text-foreground"
            >
              {formMessage}
            </Text>
          ) : null}
          <Button
            disabled={isSubmitting}
            label={isSubmitting ? "Signing out…" : "Sign out"}
            onPress={onSignOut}
          />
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
    <View className="gap-sm">
      <Text className="text-body text-foreground">Join a study</Text>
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
      <Button label="Join" onPress={onJoin} />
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
    return <Text className="text-body text-muted">Loading studies…</Text>;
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
      <Text className="text-body text-muted">{STUDIES_MESSAGES.empty}</Text>
    );
  }

  return (
    <View className="gap-sm">
      {memberships.map((membership) => (
        <Pressable
          accessibilityRole="button"
          className="gap-xs rounded-md border border-line px-md py-sm"
          key={membership.id}
          onPress={() => {
            onOpen(membership.id);
          }}
        >
          <Text className="text-body text-foreground">{membership.name}</Text>
          <Text className="text-caption text-muted">
            {studyRoleLabel(membership.role)}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
