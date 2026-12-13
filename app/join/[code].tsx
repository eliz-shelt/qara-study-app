import { Link, useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../../src/components/button";
import { LoadingMessage } from "../../src/components/loading-message";
import { ScreenHeader } from "../../src/components/screen-header";
import {
  joinReturnPath,
  signInHref,
  signUpHref,
} from "../../src/features/auth/model/session-gate";
import { useHasSession } from "../../src/features/auth/use-has-session";
import { HelpMenu } from "../../src/features/guides/help-menu";
import {
  canAcknowledgeJoin,
  JOIN_MESSAGES,
  joinNeedsAcknowledgement,
  parseInviteCode,
} from "../../src/features/studies/model/join-study";
import type { InvitePreview } from "../../src/features/studies/model/join-study";
import { studyPath } from "../../src/features/studies/model/study-membership";
import {
  useInvitePreview,
  useJoinStudy,
} from "../../src/features/studies/queries";
import { readRequiredParam } from "../../src/lib/route-params";

/**
 * Invite screen at `/join/[code]`. Shows the study name and, when one exists,
 * the Study Social Contract. It does not list sessions or members.
 */
export default function JoinScreen() {
  const params = useLocalSearchParams<{ code?: string | string[] }>();
  const code = readRequiredParam(params.code);

  if (!code.ok) {
    return <JoinFrame message={JOIN_MESSAGES.missingCode} />;
  }

  const parsed = parseInviteCode(code.value);
  if (!parsed.ok) {
    return <JoinFrame message={parsed.message} />;
  }

  return <JoinInvite code={parsed.code} />;
}

/**
 * Loads the invite preview, then asks a signed-in person to join.
 */
function JoinInvite({ code }: { readonly code: string }) {
  const preview = useInvitePreview(code);
  const hasSession = useHasSession();
  const [retryMessage, setRetryMessage] = useState<string | null>(null);

  if (hasSession === null || preview.isPending) {
    return (
      <JoinFrame>
        <LoadingMessage message="Loading invite…" />
      </JoinFrame>
    );
  }

  if (preview.isError) {
    return (
      <JoinFrame message={retryMessage ?? JOIN_MESSAGES.couldNotPreview}>
        <Button
          label="Try again"
          onPress={() => {
            setRetryMessage(null);
            preview.refetch().catch(() => {
              setRetryMessage(JOIN_MESSAGES.couldNotPreview);
            });
          }}
        />
      </JoinFrame>
    );
  }

  if (!preview.data?.ok) {
    return (
      <JoinFrame
        message={preview.data?.formMessage ?? JOIN_MESSAGES.codeInvalid}
      />
    );
  }

  return (
    <JoinFrame
      help={hasSession ? <HelpMenu ids={["joinStudy"]} /> : undefined}
      title={preview.data.preview.name}
    >
      <InviteDetails
        code={code}
        hasSession={hasSession}
        preview={preview.data.preview}
      />
    </JoinFrame>
  );
}

/**
 * Name, optional contract, and either join or a prompt to sign in.
 */
function InviteDetails({
  code,
  hasSession,
  preview,
}: {
  readonly code: string;
  readonly hasSession: boolean;
  readonly preview: InvitePreview;
}) {
  return (
    <View className="gap-md">
      {preview.socialContract ? (
        <View className="gap-xs">
          <Text className="text-body text-foreground">
            Study Social Contract
          </Text>
          <Text className="text-body text-foreground">
            {preview.socialContract}
          </Text>
        </View>
      ) : null}
      {hasSession ? (
        <JoinForm code={code} preview={preview} />
      ) : (
        <SignedOutJoin code={code} />
      )}
    </View>
  );
}

/**
 * Acknowledgement and join. The button stays off until a contract is accepted.
 */
function JoinForm({
  code,
  preview,
}: {
  readonly code: string;
  readonly preview: InvitePreview;
}) {
  const router = useRouter();
  const { isSubmitting, submit } = useJoinStudy();
  const [acknowledged, setAcknowledged] = useState(false);
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const needsAcknowledgement = joinNeedsAcknowledgement(preview.socialContract);
  const canJoin = canAcknowledgeJoin(preview.socialContract, acknowledged);

  /** Joins, then opens the study. A refusal stays on this screen. */
  function onJoin(): void {
    if (isSubmitting || !canJoin) {
      return;
    }

    submit({
      code,
      acknowledgedContract: needsAcknowledgement ? acknowledged : false,
    })
      .then((result) => {
        if (result.ok) {
          const href: unknown = studyPath(result.studyId);
          router.replace(href as Href);
          return;
        }
        setFormMessage(result.formMessage);
      })
      .catch(() => {
        setFormMessage(JOIN_MESSAGES.couldNotJoin);
      });
  }

  return (
    <View className="gap-md">
      {needsAcknowledgement ? (
        <ContractAcknowledgement
          acknowledged={acknowledged}
          onChange={(next) => {
            setAcknowledged(next);
            setFormMessage(null);
          }}
        />
      ) : null}
      {formMessage ? (
        <Text
          accessibilityLiveRegion="polite"
          className="text-body text-foreground"
        >
          {formMessage}
        </Text>
      ) : null}
      <Button
        disabled={isSubmitting || !canJoin}
        label={isSubmitting ? "Joining…" : "Join study"}
        onPress={onJoin}
      />
    </View>
  );
}

/**
 * Checkbox for the Study Social Contract shown above it.
 */
function ContractAcknowledgement({
  acknowledged,
  onChange,
}: {
  readonly acknowledged: boolean;
  readonly onChange: (acknowledged: boolean) => void;
}) {
  /** Toggles acknowledgement. */
  function onToggle(): void {
    onChange(!acknowledged);
  }

  return (
    <View className="flex-row items-start gap-sm">
      <Pressable
        accessibilityLabel="I acknowledge the Study Social Contract"
        accessibilityRole="checkbox"
        accessibilityState={{ checked: acknowledged }}
        aria-checked={acknowledged}
        className={`mt-xs min-h-6 min-w-6 items-center justify-center rounded-sm border border-line px-xs ${
          acknowledged ? "bg-accent" : "bg-background"
        }`}
        onPress={onToggle}
      >
        {acknowledged ? (
          <Text className="text-body text-accent-foreground">✓</Text>
        ) : null}
      </Pressable>
      <Text className="flex-1 text-body text-foreground" onPress={onToggle}>
        I acknowledge the Study Social Contract
      </Text>
    </View>
  );
}

/**
 * Sign-in and sign-up links that return to this invite after authentication.
 */
function SignedOutJoin({ code }: { readonly code: string }) {
  const returnTo = joinReturnPath(code);

  return (
    <View className="gap-sm">
      <Text className="text-body text-muted">
        Sign in or create an account to join.
      </Text>
      <View className="items-center gap-sm">
        <Link href={signInHref(returnTo)}>
          <Text className="text-body text-accent">Sign in</Text>
        </Link>
        <Link href={signUpHref(returnTo)}>
          <Text className="text-body text-accent">Create an account</Text>
        </Link>
      </View>
    </View>
  );
}

/**
 * Page chrome. A failed code shows only the message, never a study list.
 */
function JoinFrame({
  title = "Join",
  message,
  help,
  children,
}: {
  readonly title?: string;
  readonly message?: string;
  /** Help for joining. Omitted until the invite has loaded for a signed-in person. */
  readonly help?: ReactNode;
  readonly children?: ReactNode;
}) {
  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScreenHeader help={help} title={title} />
      <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
        <View className="w-full max-w-xl self-center gap-md px-lg py-lg">
          {message ? (
            <Text
              accessibilityLiveRegion="polite"
              className="text-body text-foreground"
            >
              {message}
            </Text>
          ) : null}
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
