import { Redirect, useRouter, type Href } from "expo-router";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../../../src/components/button";
import { ScreenHeader } from "../../../src/components/screen-header";
import { TextField } from "../../../src/components/text-field";
import {
  canCreateStudy,
  CREATE_STUDY_MESSAGES,
} from "../../../src/features/studies/model/create-study";
import type { CreateStudyField } from "../../../src/features/studies/model/create-study";
import {
  STUDIES_MESSAGES,
  STUDIES_PATH,
  studyPath,
} from "../../../src/features/studies/model/study-membership";
import {
  useCreateStudy,
  useOwnBirthdate,
} from "../../../src/features/studies/queries";

/**
 * Create form at `/studies/new`. Teens are sent back to `/studies`.
 * The form never asks for an invite code.
 */
export default function CreateStudyScreen() {
  const birthdate = useOwnBirthdate();

  if (birthdate.isPending) {
    return <CreateStudyStatus title="Loading" />;
  }

  if (birthdate.isError) {
    return (
      <CreateStudyStatus
        title="Studies"
        message={STUDIES_MESSAGES.couldNotCheckAge}
      />
    );
  }

  if (!canCreateStudy(birthdate.data)) {
    const href: unknown = STUDIES_PATH;
    return <Redirect href={href as Href} />;
  }

  return <CreateStudyForm />;
}

/**
 * Loading or age-check failure. The form stays unmounted so a teen never sees it.
 */
function CreateStudyStatus({
  title,
  message,
}: {
  readonly title: string;
  readonly message?: string;
}) {
  const router = useRouter();

  /** Returns to the studies list. */
  function onBack(): void {
    const href: unknown = STUDIES_PATH;
    router.replace(href as Href);
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScreenHeader title={title} />
      <View className="w-full max-w-xl self-center gap-md px-lg py-lg">
        {message ? (
          <Text
            accessibilityLiveRegion="polite"
            className="text-body text-foreground"
          >
            {message}
          </Text>
        ) : null}
        <Button label="Studies" onPress={onBack} />
      </View>
    </SafeAreaView>
  );
}

/**
 * Name, description, and optional Study Social Contract.
 */
function CreateStudyForm() {
  const router = useRouter();
  const { isSubmitting, submit } = useCreateStudy();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [socialContract, setSocialContract] = useState("");
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<CreateStudyField, string>>
  >({});
  const [formMessage, setFormMessage] = useState<string | null>(null);

  /** Clears messages after the user edits the form. */
  function clearStatus(): void {
    setFieldErrors({});
    setFormMessage(null);
  }

  /** Returns to the studies list. */
  function onCancel(): void {
    const href: unknown = STUDIES_PATH;
    router.replace(href as Href);
  }

  /** Validates the form and creates the study. */
  function onSubmit(): void {
    if (isSubmitting) {
      return;
    }

    submit({ name, description, socialContract })
      .then((result) => {
        if (result.ok) {
          const href: unknown = studyPath(result.studyId);
          router.replace(href as Href);
          return;
        }
        setFieldErrors(result.fieldErrors);
        setFormMessage(result.formMessage ?? null);
      })
      .catch(() => {
        setFormMessage(CREATE_STUDY_MESSAGES.couldNotCreate);
      });
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >
        <ScreenHeader title="Create Study" />
        <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
          <View className="w-full max-w-xl self-center gap-md px-lg py-lg">
            <TextField
              autoCapitalize="words"
              error={fieldErrors.name}
              label="Name"
              onChangeText={(value) => {
                setName(value);
                clearStatus();
              }}
              value={name}
            />
            <TextField
              autoCapitalize="sentences"
              autoCorrect
              error={fieldErrors.description}
              label="Description"
              multiline
              onChangeText={(value) => {
                setDescription(value);
                clearStatus();
              }}
              placeholder="Optional"
              value={description}
            />
            <TextField
              autoCapitalize="sentences"
              autoCorrect
              error={fieldErrors.socialContract}
              label="Study Social Contract"
              multiline
              onChangeText={(value) => {
                setSocialContract(value);
                clearStatus();
              }}
              placeholder="Optional"
              value={socialContract}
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
              label={isSubmitting ? "Creating study…" : "Create Study"}
              onPress={onSubmit}
            />
            <Pressable accessibilityRole="button" onPress={onCancel}>
              <Text className="text-body text-accent text-center">Cancel</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
