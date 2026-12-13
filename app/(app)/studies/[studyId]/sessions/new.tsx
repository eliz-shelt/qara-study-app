import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useRef, useState, type ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../../../../../src/components/button";
import { LoadingMessage } from "../../../../../src/components/loading-message";
import { ComingSoonScreen } from "../../../../../src/components/coming-soon-screen";
import { ScreenHeader } from "../../../../../src/components/screen-header";
import { TextField } from "../../../../../src/components/text-field";
import { HelpMenu } from "../../../../../src/features/guides/help-menu";
import {
  DRAFT_SESSION_MESSAGES,
  draftSaveFormMessage,
} from "../../../../../src/features/sessions/model/draft-session";
import {
  isPublishAfterSaveFailure,
  newSessionButtonLabels,
  newSessionPublishPress,
  newSessionSavePress,
  savedDraftPublishMessage,
} from "../../../../../src/features/sessions/model/new-session-actions";
import type {
  CreateSessionResult,
  NewSessionFormState,
  SessionCreateMode,
} from "../../../../../src/features/sessions/model/new-session-actions";
import { SESSION_READER_MESSAGES } from "../../../../../src/features/sessions/model/session-reader";
import type {
  DraftSessionField,
  ResourceFieldError,
  ResourceType,
} from "../../../../../src/features/sessions/model/draft-session";
import { MeetingMenus } from "../../../../../src/features/sessions/meeting-menus";
import { useSaveDraftSession } from "../../../../../src/features/sessions/queries";
import {
  isStudyLeader,
  STUDIES_MESSAGES,
  studyPath,
} from "../../../../../src/features/studies/model/study-membership";
import { useStudyMembership } from "../../../../../src/features/studies/queries";
import { readUuidParam } from "../../../../../src/lib/route-params";

/**
 * One passage row on the author form.
 */
type PassageRow = {
  /** Stable key while the leader adds and removes rows. */
  readonly id: number;
  /** Citation typed in this row. */
  readonly citation: string;
};

/**
 * One resource row on the author form.
 */
type ResourceRow = {
  /** Stable key while the leader adds and removes rows. */
  readonly id: number;
  /** Note or link. */
  readonly type: ResourceType;
  /** Note text, or the optional label of a link. */
  readonly body: string;
  /** Link URL. */
  readonly url: string;
};

/**
 * Draft author form at `/studies/[studyId]/sessions/new`.
 * Leaders save a World English Bible draft. Members are told this page is not for them.
 */
export default function NewSessionScreen() {
  const params = useLocalSearchParams<{ studyId: string }>();
  const studyId = readUuidParam(params.studyId);

  if (!studyId.ok) {
    return (
      <ComingSoonScreen
        title="New session"
        message="This page needs a valid study."
      />
    );
  }

  return <NewSessionGate studyId={studyId.value} />;
}

/**
 * Loads the caller's role and shows the form only to a leader.
 *
 * @param props - The study being authored.
 * @param props.studyId - Study id from the path.
 */
function NewSessionGate({ studyId }: { readonly studyId: string }) {
  const membership = useStudyMembership(studyId);
  const onBack = useBackToStudy(studyId);
  const [retryMessage, setRetryMessage] = useState<string | null>(null);

  if (membership.isPending) {
    return (
      <AuthorFrame onBack={onBack} title="New session">
        <LoadingMessage message="Loading study…" />
      </AuthorFrame>
    );
  }

  if (membership.isError) {
    return (
      <AuthorFrame onBack={onBack} title="New session">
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
      </AuthorFrame>
    );
  }

  if (membership.data === null || membership.data === undefined) {
    return (
      <AuthorFrame onBack={onBack} title="New session">
        <Text className="text-body text-foreground">
          {STUDIES_MESSAGES.unavailable}
        </Text>
      </AuthorFrame>
    );
  }

  if (!isStudyLeader(membership.data.role)) {
    return (
      <AuthorFrame onBack={onBack} title="New session">
        <Text className="text-body text-foreground">
          Only leaders can create a session.
        </Text>
      </AuthorFrame>
    );
  }

  return <DraftSessionForm onBack={onBack} studyId={studyId} />;
}

/**
 * Title, optional meeting time, passages, and at least one resource.
 * Save as draft stores the session. Publish session stores it and lets the group read it.
 *
 * @param props - Study and the way back to it.
 * @param props.studyId - Study that will own the session.
 * @param props.onBack - Returns to the study home.
 */
function DraftSessionForm({
  studyId,
  onBack,
}: {
  readonly studyId: string;
  readonly onBack: () => void;
}) {
  const { submit, publishSaved } = useSaveDraftSession();
  const nextRowId = useRef(1);
  const [title, setTitle] = useState("");
  const [meetingDate, setMeetingDate] = useState("");
  const [meetingTime, setMeetingTime] = useState("");
  const [passages, setPassages] = useState<readonly PassageRow[]>([
    { id: 0, citation: "" },
  ]);
  const [resources, setResources] = useState<readonly ResourceRow[]>([
    { id: 0, type: "text", body: "", url: "" },
  ]);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<DraftSessionField, string>>
  >({});
  const [passageErrors, setPassageErrors] = useState<
    Partial<Record<number, string>>
  >({});
  const [resourceErrors, setResourceErrors] = useState<
    Partial<Record<number, ResourceFieldError>>
  >({});
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [pendingMode, setPendingMode] = useState<SessionCreateMode | null>(
    null,
  );
  const [savedSessionId, setSavedSessionId] = useState<string | null>(null);
  const [incomplete, setIncomplete] = useState(false);
  const inFlight = useRef(false);

  /** Clears the form message while the draft has not been created yet. */
  function clearStatus(): void {
    if (savedSessionId === null) {
      setFormMessage(null);
    }
  }

  /** Allocates a row id that stays unique for this form. */
  function allocateRowId(): number {
    const id = nextRowId.current;
    nextRowId.current += 1;
    return id;
  }

  const formState: NewSessionFormState = {
    pending: pendingMode,
    sessionId: savedSessionId,
    incomplete,
  };
  const labels = newSessionButtonLabels(pendingMode);

  /** Shows field errors, or keeps a finished draft so publish can be retried. */
  function applyCreateResult(result: CreateSessionResult): void {
    if (result.ok) {
      onBack();
      return;
    }
    if (isPublishAfterSaveFailure(result)) {
      setSavedSessionId(result.sessionId);
      setIncomplete(false);
      setFormMessage(savedDraftPublishMessage(result.message));
      return;
    }
    setFieldErrors(result.fieldErrors);
    setPassageErrors(errorsByRow(passages, result.passageErrors));
    setResourceErrors(errorsByRow(resources, result.resourceErrors));
    setFormMessage(draftSaveFormMessage(result));
    if (result.sessionId) {
      setSavedSessionId(result.sessionId);
      setIncomplete(true);
    }
  }

  /** Validates the form and saves it. Publishes when `mode` is `publish`. */
  function beginCreate(mode: SessionCreateMode): void {
    if (inFlight.current) {
      return;
    }
    inFlight.current = true;
    setPendingMode(mode);
    submit(
      studyId,
      {
        title,
        meetingDate,
        meetingTime,
        passages: passages.map((row) => row.citation),
        resources: resources.map((row) => ({
          type: row.type,
          body: row.body,
          url: row.url,
        })),
      },
      mode,
    )
      .then(applyCreateResult)
      .catch(() => {
        setFormMessage(
          mode === "publish"
            ? SESSION_READER_MESSAGES.couldNotPublish
            : DRAFT_SESSION_MESSAGES.couldNotSave,
        );
      })
      .finally(() => {
        inFlight.current = false;
        setPendingMode(null);
      });
  }

  /** Publishes a draft this form already saved. */
  function beginPublishSaved(sessionId: string): void {
    if (inFlight.current) {
      return;
    }
    inFlight.current = true;
    setPendingMode("publish");
    publishSaved(studyId, sessionId)
      .then((result) => {
        if (result.ok) {
          onBack();
          return;
        }
        setFormMessage(savedDraftPublishMessage(result.message));
      })
      .catch(() => {
        setFormMessage(
          savedDraftPublishMessage(SESSION_READER_MESSAGES.couldNotPublish),
        );
      })
      .finally(() => {
        inFlight.current = false;
        setPendingMode(null);
      });
  }

  /** Saves the session and returns to the study. */
  function onSaveDraft(): void {
    const action = newSessionSavePress(formState);
    if (action === "leave") {
      onBack();
      return;
    }
    if (action === "create") {
      beginCreate("draft");
    }
  }

  /** Saves the session and publishes it, or publishes the draft already saved. */
  function onPublish(): void {
    const action = newSessionPublishPress(formState);
    if (action === "publish-saved" && savedSessionId !== null) {
      beginPublishSaved(savedSessionId);
      return;
    }
    if (action === "create") {
      beginCreate("publish");
    }
  }

  return (
    <AuthorFrame
      help={<HelpMenu ids={["newSessionForm"]} />}
      onBack={onBack}
      title="New session"
    >
      <TextField
        autoCapitalize="sentences"
        autoCorrect
        error={fieldErrors.title}
        label="Title"
        onChangeText={(value) => {
          setTitle(value);
          setFieldErrors((errors) => ({ ...errors, title: undefined }));
          clearStatus();
        }}
        value={title}
      />
      <MeetingMenus
        date={meetingDate}
        dateError={fieldErrors.meetingDate}
        onChangeDate={(value) => {
          setMeetingDate(value);
          setFieldErrors((errors) => ({ ...errors, meetingDate: undefined }));
          clearStatus();
        }}
        onChangeTime={(value) => {
          setMeetingTime(value);
          setFieldErrors((errors) => ({ ...errors, meetingTime: undefined }));
          clearStatus();
        }}
        time={meetingTime}
        timeError={fieldErrors.meetingTime}
      />
      <View className="gap-lg">
        <Text className="text-body text-foreground">
          This is the passage the group will read.
        </Text>
        {passages.map((row, index) => (
          <View className="gap-sm" key={row.id}>
            <TextField
              autoCapitalize="words"
              error={passageErrors[row.id]}
              hint="A verse range or a whole chapter, such as John 1:1–5 or Psalm 23."
              hintVisible
              label={rowLabel("Passage", index, passages.length)}
              onChangeText={(value) => {
                setPassages((rows) =>
                  rows.map((item) =>
                    item.id === row.id ? { ...item, citation: value } : item,
                  ),
                );
                setPassageErrors((errors) => clearRowError(errors, row.id));
                clearStatus();
              }}
              placeholder="John 1:1–5"
              value={row.citation}
            />
            {passages.length > 1 ? (
              <RemoveRow
                label={`Remove ${rowLabel("passage", index, passages.length)}`}
                onPress={() => {
                  setPassages((rows) =>
                    rows.filter((item) => item.id !== row.id),
                  );
                  setPassageErrors((errors) => clearRowError(errors, row.id));
                  clearStatus();
                }}
              />
            ) : null}
          </View>
        ))}
        <AddRow
          label="Add another passage"
          onPress={() => {
            const id = allocateRowId();
            setPassages((rows) => [...rows, { id, citation: "" }]);
            clearStatus();
          }}
        />
      </View>
      {resources.map((row, index) => (
        <ResourceFields
          error={resourceErrors[row.id]}
          index={index}
          key={row.id}
          onChange={(next) => {
            setResources((rows) =>
              rows.map((item) => (item.id === row.id ? next : item)),
            );
            setResourceErrors((errors) => clearRowError(errors, row.id));
            clearStatus();
          }}
          onRemove={
            resources.length > 1
              ? () => {
                  setResources((rows) =>
                    rows.filter((item) => item.id !== row.id),
                  );
                  setResourceErrors((errors) => clearRowError(errors, row.id));
                  clearStatus();
                }
              : undefined
          }
          row={row}
          total={resources.length}
        />
      ))}
      <AddRow
        label="Add another resource"
        onPress={() => {
          const id = allocateRowId();
          setResources((rows) => [
            ...rows,
            { id, type: "text", body: "", url: "" },
          ]);
          clearStatus();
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
      <View className="gap-sm">
        <Button
          disabled={newSessionSavePress(formState) === "blocked"}
          label={labels.save}
          onPress={onSaveDraft}
        />
        <Button
          disabled={newSessionPublishPress(formState) === "blocked"}
          label={labels.publish}
          onPress={onPublish}
        />
      </View>
    </AuthorFrame>
  );
}

/**
 * Note or link fields for one resource row.
 *
 * @param props - The row and its callbacks.
 * @param props.row - Current resource values.
 * @param props.index - Position in the list, starting at 0.
 * @param props.total - How many resource rows are on the form.
 * @param props.error - Field message for this row.
 * @param props.onChange - Replaces this row.
 * @param props.onRemove - Removes this row when more than one exists.
 */
function ResourceFields({
  row,
  index,
  total,
  error,
  onChange,
  onRemove,
}: {
  readonly row: ResourceRow;
  readonly index: number;
  readonly total: number;
  readonly error: ResourceFieldError | undefined;
  readonly onChange: (row: ResourceRow) => void;
  readonly onRemove: (() => void) | undefined;
}) {
  const name = rowLabel("Resource", index, total);
  return (
    <View className="gap-sm">
      <Text className="text-body text-foreground">{name}</Text>
      <View className="flex-row flex-wrap gap-md">
        <TypeChoice
          label="Note"
          onPress={() => {
            onChange({ ...row, type: "text" });
          }}
          selected={row.type === "text"}
        />
        <TypeChoice
          label="Link"
          onPress={() => {
            onChange({ ...row, type: "link" });
          }}
          selected={row.type === "link"}
        />
      </View>
      {row.type === "text" ? (
        <TextField
          autoCapitalize="sentences"
          autoCorrect
          error={error?.field === "body" ? error.message : undefined}
          label={`${name} note`}
          multiline
          onChangeText={(value) => {
            onChange({ ...row, body: value });
          }}
          value={row.body}
        />
      ) : (
        <View className="gap-sm">
          <TextField
            autoCapitalize="none"
            autoCorrect={false}
            error={error?.field === "url" ? error.message : undefined}
            label={`${name} link`}
            onChangeText={(value) => {
              onChange({ ...row, url: value });
            }}
            placeholder="https://"
            value={row.url}
          />
          <TextField
            autoCapitalize="sentences"
            autoCorrect
            error={error?.field === "body" ? error.message : undefined}
            label={`${name} label`}
            onChangeText={(value) => {
              onChange({ ...row, body: value });
            }}
            placeholder="Optional"
            value={row.body}
          />
        </View>
      )}
      {onRemove ? (
        <RemoveRow label={`Remove ${name.toLowerCase()}`} onPress={onRemove} />
      ) : null}
    </View>
  );
}

/**
 * A note-or-link choice.
 *
 * @param props - Label, selection, and press handler.
 * @param props.label - Visible name.
 * @param props.selected - True when this type is the row's current type.
 * @param props.onPress - Selects this type.
 */
function TypeChoice({
  label,
  selected,
  onPress,
}: {
  readonly label: string;
  readonly selected: boolean;
  readonly onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className="rounded-md border border-line px-md py-sm"
      onPress={onPress}
    >
      <Text
        className={`text-body ${selected ? "text-accent" : "text-foreground"}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Adds a passage or resource row.
 *
 * @param props - Label and press handler.
 * @param props.label - Visible name.
 * @param props.onPress - Appends a row.
 */
function AddRow({
  label,
  onPress,
}: {
  readonly label: string;
  readonly onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      className="self-start justify-center py-md"
      onPress={onPress}
    >
      <Text className="text-body text-accent">{label}</Text>
    </Pressable>
  );
}

/**
 * Removes a passage or resource row.
 *
 * @param props - Label and press handler.
 * @param props.label - Accessible name, including which row.
 * @param props.onPress - Drops that row.
 */
function RemoveRow({
  label,
  onPress,
}: {
  readonly label: string;
  readonly onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      className="self-start justify-center py-md"
      onPress={onPress}
    >
      <Text className="text-body text-accent">{label}</Text>
    </Pressable>
  );
}

/**
 * Shared chrome for the author form: a way back, then the page body.
 *
 * @param props - Title, back handler, and body.
 * @param props.title - Page title.
 * @param props.onBack - Returns to the study home.
 * @param props.help - Help for the form. Omitted on a loading or error screen.
 * @param props.children - Form or status content.
 */
function AuthorFrame({
  title,
  onBack,
  help,
  children,
}: {
  readonly title: string;
  readonly onBack: () => void;
  /** Help for the form. Omitted on a loading or error screen. */
  readonly help?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScreenHeader help={help} onBack={onBack} title={title} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >
        <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
          <View className="w-full max-w-xl self-center gap-lg px-lg py-lg">
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/**
 * Returns to the study home.
 *
 * @param studyId - Study that owns this form.
 * @returns A press handler.
 */
function useBackToStudy(studyId: string): () => void {
  const router = useRouter();
  return () => {
    const href: unknown = studyPath(studyId);
    router.replace(href as Href);
  };
}

/**
 * Names a row. A single row has no number.
 *
 * @param noun - Passage or Resource.
 * @param index - Position, starting at 0.
 * @param total - How many rows exist.
 * @returns The label shown on that row.
 */
function rowLabel(noun: string, index: number, total: number): string {
  if (total === 1) {
    return noun;
  }
  return `${noun} ${index + 1}`;
}

/**
 * Copies row messages onto the ids the form uses as keys.
 *
 * @param rows - Current rows, in form order.
 * @param messages - Messages in that same order.
 * @returns Messages keyed by row id.
 */
function errorsByRow<T extends { readonly id: number }, TMessage>(
  rows: readonly T[],
  messages: readonly (TMessage | undefined)[],
): Partial<Record<number, TMessage>> {
  const errors: Partial<Record<number, TMessage>> = {};
  rows.forEach((row, index) => {
    const message = messages[index];
    if (message !== undefined) {
      errors[row.id] = message;
    }
  });
  return errors;
}

/**
 * Drops one row's message.
 *
 * @param errors - Messages keyed by row id.
 * @param id - Row to clear.
 * @returns The remaining messages.
 */
function clearRowError<TMessage>(
  errors: Partial<Record<number, TMessage>>,
  id: number,
): Partial<Record<number, TMessage>> {
  if (errors[id] === undefined) {
    return errors;
  }
  const next = { ...errors };
  delete next[id];
  return next;
}
