import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../../src/components/button";
import { LoadingMessage } from "../../src/components/loading-message";
import { ScreenHeader } from "../../src/components/screen-header";
import { SignOutButton } from "../../src/components/sign-out-button";
import { TextField } from "../../src/components/text-field";
import { PROFILE_MESSAGES } from "../../src/features/profile/model/edit-profile";
import {
  useAccountProfile,
  useSaveDisplayName,
} from "../../src/features/profile/queries";

/**
 * Profile at `/profile`. The person can change their display name.
 * Email is shown and is not edited here. Sign out lives on this screen.
 */
export default function ProfileScreen() {
  const profile = useAccountProfile();
  const { isSubmitting, submit } = useSaveDisplayName();
  const [draft, setDraft] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formMessage, setFormMessage] = useState<string | null>(null);

  const displayName = draft ?? profile.data?.displayName ?? "";

  /** Clears the last result after the person edits the name. */
  function onChangeName(value: string): void {
    setDraft(value);
    setFieldError(null);
    setFormMessage(null);
  }

  /** Saves the display name. Field and form messages stay on this screen. */
  function onSave(): void {
    if (!profile.data) {
      return;
    }
    setFieldError(null);
    setFormMessage(null);
    submit(profile.data.displayName, displayName)
      .then((result) => {
        if (!result.ok) {
          setFieldError(result.fieldMessage ?? null);
          setFormMessage(result.formMessage ?? null);
          return;
        }
        setDraft(null);
        setFormMessage(PROFILE_MESSAGES.saved);
      })
      .catch(() => {
        setFormMessage(PROFILE_MESSAGES.couldNotSave);
      });
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScreenHeader title="Profile" />
      <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
        <View className="w-full max-w-xl self-center gap-xl px-lg py-lg">
          {profile.isPending ? (
            <LoadingMessage message="Loading your profile…" />
          ) : null}
          {profile.isError ? (
            <View className="gap-sm">
              <Text
                accessibilityLiveRegion="polite"
                className="text-body text-foreground"
              >
                {PROFILE_MESSAGES.couldNotLoad}
              </Text>
              <Button
                label="Try again"
                onPress={() => {
                  profile.refetch().catch(() => {
                    setFormMessage(PROFILE_MESSAGES.couldNotLoad);
                  });
                }}
              />
            </View>
          ) : null}
          {profile.data ? (
            <View className="gap-lg">
              {profile.data.email.length > 0 ? (
                <View className="gap-xs">
                  <Text className="text-body text-foreground">
                    {PROFILE_MESSAGES.emailLabel}
                  </Text>
                  <Text className="text-body text-muted">
                    {profile.data.email}
                  </Text>
                </View>
              ) : null}
              <TextField
                autoComplete="username"
                error={fieldError ?? undefined}
                label={PROFILE_MESSAGES.displayNameLabel}
                onChangeText={onChangeName}
                onSubmitEditing={onSave}
                returnKeyType="done"
                textContentType="username"
                value={displayName}
              />
              <Text className="text-caption text-muted">
                {PROFILE_MESSAGES.displayNameHint}
              </Text>
              <View className="items-center">
                <Button
                  disabled={isSubmitting}
                  label={
                    isSubmitting
                      ? PROFILE_MESSAGES.saving
                      : PROFILE_MESSAGES.save
                  }
                  onPress={onSave}
                />
              </View>
            </View>
          ) : null}
          {formMessage ? (
            <Text
              accessibilityLiveRegion="polite"
              className="text-center text-body text-foreground"
            >
              {formMessage}
            </Text>
          ) : null}
          <View className="mt-xl items-center border-t border-line pt-xl">
            <SignOutButton />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
