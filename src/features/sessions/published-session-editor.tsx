import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Button } from "../../components/button";
import { TextField } from "../../components/text-field";
import { MeetingMenus } from "./meeting-menus";
import { parseSessionDetails } from "./model/draft-session";
import { meetingFormValue } from "./model/meeting-choices";
import { SESSION_READER_MESSAGES } from "./model/session-reader";
import type { ReaderResource } from "./model/session-reader";
import type { PublishedSessionEdits } from "./queries";

/**
 * Title and meeting fields for a draft. A published session keeps its title.
 *
 * @param props - The saved details and the write action.
 * @param props.title - Current session title.
 * @param props.meetingAt - Current meeting time, or null.
 * @param props.edits - Detail writes.
 */
export function DraftDetailsForm({
  title,
  meetingAt,
  edits,
}: {
  readonly title: string;
  readonly meetingAt: string | null;
  readonly edits: PublishedSessionEdits;
}) {
  const initialMeeting = meetingFormValue(meetingAt);
  const [nextTitle, setNextTitle] = useState(title);
  const [meetingDate, setMeetingDate] = useState(initialMeeting.date);
  const [meetingTime, setMeetingTime] = useState(initialMeeting.time);
  const [titleError, setTitleError] = useState<string | undefined>(undefined);
  const [dateError, setDateError] = useState<string | undefined>(undefined);
  const [timeError, setTimeError] = useState<string | undefined>(undefined);
  const [message, setMessage] = useState<string | null>(null);

  /** Validates the title and meeting time, then saves them. */
  function onSave(): void {
    const parsed = parseSessionDetails({
      title: nextTitle,
      meetingDate,
      meetingTime,
    });
    if (!parsed.ok) {
      setTitleError(parsed.fieldErrors.title);
      setDateError(parsed.fieldErrors.meetingDate);
      setTimeError(parsed.fieldErrors.meetingTime);
      setMessage(null);
      return;
    }
    setTitleError(undefined);
    setDateError(undefined);
    setTimeError(undefined);
    setMessage(null);
    edits
      .saveDetails({ title: nextTitle, meetingDate, meetingTime })
      .then((result) => {
        if (!result.ok) {
          setMessage(result.message);
        }
      })
      .catch(() => {
        setMessage(SESSION_READER_MESSAGES.couldNotSaveDetails);
      });
  }

  return (
    <View className="gap-lg">
      <TextField
        autoCapitalize="sentences"
        error={titleError}
        label="Title"
        onChangeText={(value) => {
          setNextTitle(value);
          setTitleError(undefined);
          setMessage(null);
        }}
        value={nextTitle}
      />
      <MeetingMenus
        date={meetingDate}
        dateError={dateError}
        onChangeDate={(value) => {
          setMeetingDate(value);
          setDateError(undefined);
          setMessage(null);
        }}
        onChangeTime={(value) => {
          setMeetingTime(value);
          setTimeError(undefined);
          setMessage(null);
        }}
        time={meetingTime}
        timeError={timeError}
      />
      {message ? (
        <Text
          accessibilityLiveRegion="polite"
          className="text-body text-foreground"
        >
          {message}
        </Text>
      ) : null}
      <Button
        disabled={edits.isSavingDetails}
        label={edits.isSavingDetails ? "Saving…" : "Save"}
        onPress={onSave}
      />
    </View>
  );
}

/**
 * Add-passage and resource forms for a session a leader can edit.
 */
export function PublishedSessionEditor({
  resources,
  edits,
}: {
  /** Resources the leader can change. */
  readonly resources: readonly ReaderResource[];
  /** Writes that refresh the reader. */
  readonly edits: PublishedSessionEdits;
}) {
  return (
    <View className="gap-md">
      <AddPassageForm edits={edits} />
      {resources.map((resource) => (
        <ResourceEditor edits={edits} key={resource.id} resource={resource} />
      ))}
      <AddResourceForm edits={edits} />
    </View>
  );
}

/**
 * One citation field that adds a passage.
 *
 * @param props - The edit actions.
 * @param props.edits - Passage writes.
 */
function AddPassageForm({ edits }: { readonly edits: PublishedSessionEdits }) {
  const [citation, setCitation] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  /** Adds the citation and clears it when the passage is saved. */
  function onAdd(): void {
    edits
      .addPassage(citation)
      .then((result) => {
        if (result.ok) {
          setCitation("");
          setMessage(null);
          return;
        }
        setMessage(result.message);
      })
      .catch(() => {
        setMessage(SESSION_READER_MESSAGES.couldNotAddPassage);
      });
  }

  return (
    <View className="gap-sm">
      <TextField
        autoCapitalize="words"
        autoCorrect={false}
        error={message ?? undefined}
        hint="A verse range or a whole chapter, such as John 1:1–5 or Psalm 23."
        hintVisible
        label="Add a passage"
        onChangeText={(value) => {
          setCitation(value);
          setMessage(null);
        }}
        placeholder="John 1:1–5"
        value={citation}
      />
      <Button
        disabled={edits.isSaving || citation.trim().length === 0}
        label={edits.isSaving ? "Saving…" : "Add passage"}
        onPress={onAdd}
      />
    </View>
  );
}

/**
 * Edits one existing note or link. The type stays as it was stored.
 *
 * @param props - The resource and the edit actions.
 * @param props.resource - The stored resource.
 * @param props.edits - Resource writes.
 */
function ResourceEditor({
  resource,
  edits,
}: {
  readonly resource: ReaderResource;
  readonly edits: PublishedSessionEdits;
}) {
  const [body, setBody] = useState(resource.body ?? "");
  const [url, setUrl] = useState(resource.url ?? "");
  const [message, setMessage] = useState<string | null>(null);

  /** Saves the note or link. */
  function onSave(): void {
    edits
      .saveResource(resource.id, { type: resource.type, body, url })
      .then((result) => {
        if (result.ok) {
          setMessage(null);
          return;
        }
        setMessage(result.message);
      })
      .catch(() => {
        setMessage(SESSION_READER_MESSAGES.couldNotSaveResource);
      });
  }

  /** Removes the resource. */
  function onRemove(): void {
    edits
      .removeResource(resource.id)
      .then((result) => {
        if (!result.ok) {
          setMessage(result.message);
        }
      })
      .catch(() => {
        setMessage(SESSION_READER_MESSAGES.couldNotRemoveResource);
      });
  }

  const label = resource.type === "text" ? "Note" : "Link";
  return (
    <View className="gap-sm">
      <Text className="text-body text-foreground">{label}</Text>
      {resource.type === "text" ? (
        <TextField
          autoCapitalize="sentences"
          autoCorrect
          label="Note"
          multiline
          onChangeText={(value) => {
            setBody(value);
            setMessage(null);
          }}
          value={body}
        />
      ) : (
        <View className="gap-sm">
          <TextField
            autoCapitalize="none"
            autoCorrect={false}
            label="Link"
            onChangeText={(value) => {
              setUrl(value);
              setMessage(null);
            }}
            placeholder="https://"
            value={url}
          />
          <TextField
            autoCapitalize="sentences"
            autoCorrect
            label="Link label"
            onChangeText={(value) => {
              setBody(value);
              setMessage(null);
            }}
            value={body}
          />
        </View>
      )}
      {message ? (
        <Text
          accessibilityLiveRegion="polite"
          className="text-body text-foreground"
        >
          {message}
        </Text>
      ) : null}
      <Button
        disabled={edits.isSaving}
        label={edits.isSaving ? "Saving…" : "Save resource"}
        onPress={onSave}
      />
      <Pressable
        accessibilityRole="button"
        disabled={edits.isSaving}
        onPress={onRemove}
      >
        <Text className="text-body text-accent">Remove resource</Text>
      </Pressable>
    </View>
  );
}

/**
 * A blank note or link the leader can add.
 *
 * @param props - The edit actions.
 * @param props.edits - Resource writes.
 */
function AddResourceForm({ edits }: { readonly edits: PublishedSessionEdits }) {
  const [type, setType] = useState<"text" | "link">("text");
  const [body, setBody] = useState("");
  const [url, setUrl] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  /** Inserts the resource and clears the form when it is saved. */
  function onAdd(): void {
    edits
      .saveResource(null, { type, body, url })
      .then((result) => {
        if (result.ok) {
          setBody("");
          setUrl("");
          setMessage(null);
          return;
        }
        setMessage(result.message);
      })
      .catch(() => {
        setMessage(SESSION_READER_MESSAGES.couldNotSaveResource);
      });
  }

  return (
    <View className="gap-sm">
      <Text className="text-body text-foreground">Add a resource</Text>
      <View className="flex-row flex-wrap gap-md">
        <TypeChoice
          label="Note"
          onPress={() => {
            setType("text");
            setMessage(null);
          }}
          selected={type === "text"}
        />
        <TypeChoice
          label="Link"
          onPress={() => {
            setType("link");
            setMessage(null);
          }}
          selected={type === "link"}
        />
      </View>
      {type === "text" ? (
        <TextField
          autoCapitalize="sentences"
          autoCorrect
          label="Note"
          multiline
          onChangeText={(value) => {
            setBody(value);
            setMessage(null);
          }}
          value={body}
        />
      ) : (
        <View className="gap-sm">
          <TextField
            autoCapitalize="none"
            autoCorrect={false}
            label="Link"
            onChangeText={(value) => {
              setUrl(value);
              setMessage(null);
            }}
            placeholder="https://"
            value={url}
          />
          <TextField
            autoCapitalize="sentences"
            autoCorrect
            label="Link label"
            onChangeText={(value) => {
              setBody(value);
              setMessage(null);
            }}
            value={body}
          />
        </View>
      )}
      {message ? (
        <Text
          accessibilityLiveRegion="polite"
          className="text-body text-foreground"
        >
          {message}
        </Text>
      ) : null}
      <Button
        disabled={edits.isSaving}
        label={edits.isSaving ? "Saving…" : "Add resource"}
        onPress={onAdd}
      />
    </View>
  );
}

/**
 * A note-or-link choice.
 *
 * @param props - Label, selection, and press handler.
 * @param props.label - Visible name.
 * @param props.selected - True when this type is selected.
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
