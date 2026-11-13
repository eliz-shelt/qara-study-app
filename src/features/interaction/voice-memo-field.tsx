import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";

import {
  isAcceptableRecording,
  formatVoiceDuration,
  keptRecordingDuration,
  shouldStopRecording,
  VOICE_MAX_DURATION_MS,
  VOICE_MAX_DURATION_SECONDS,
  VOICE_MESSAGES,
  VOICE_MIME_TYPE,
  voiceRecordingOffer,
} from "./model/voice-memo";
import type { VoiceRecording } from "./model/voice-memo";

/**
 * Whether a take is being captured, kept, or absent.
 */
type VoiceCapturePhase = "idle" | "recording" | "ready";

/**
 * Props for the record control on a comment, question, or reply.
 */
export type VoiceMemoFieldProps = {
  /** True while a post is in flight. */
  readonly disabled: boolean;
  /** False for a teen, or until the viewer's age is known. */
  readonly mayRecord: boolean;
  /** The take that will be posted, or null. */
  readonly recording: VoiceRecording | null;
  /** Replaces the take. Null clears it. */
  readonly onRecording: (recording: VoiceRecording | null) => void;
  /** Reports idle, recording, or ready so the post button can wait. */
  readonly onCaptureState: (phase: VoiceCapturePhase) => void;
};

/**
 * Record control for one composer.
 * Web uses `MediaRecorder` with `audio/mp4`. Native uses `expo-audio`.
 */
export function VoiceMemoField({
  disabled,
  mayRecord,
  recording,
  onRecording,
  onCaptureState,
}: VoiceMemoFieldProps) {
  if (!mayRecord) {
    return null;
  }
  const offer = voiceRecordingOffer(
    Platform.OS === "web" ? "web" : "native",
    Platform.OS === "web" && mediaRecorderSupportsMp4(),
  );
  if (offer.kind === "text-only") {
    return <Text className="text-caption text-muted">{offer.message}</Text>;
  }
  if (Platform.OS === "web") {
    return (
      <WebVoiceRecorder
        disabled={disabled}
        onCaptureState={onCaptureState}
        onRecording={onRecording}
        recording={recording}
      />
    );
  }
  return (
    <NativeVoiceRecorder
      disabled={disabled}
      onCaptureState={onCaptureState}
      onRecording={onRecording}
      recording={recording}
    />
  );
}

/**
 * True when this browser can record AAC in an MP4 container.
 *
 * @returns Whether `MediaRecorder` accepts `audio/mp4`.
 */
function mediaRecorderSupportsMp4(): boolean {
  return (
    typeof MediaRecorder !== "undefined" &&
    MediaRecorder.isTypeSupported(VOICE_MIME_TYPE)
  );
}

/**
 * The buttons and status line shared by the web and native recorders.
 */
function VoiceMemoChrome({
  phase,
  elapsedMillis,
  message,
  disabled,
  onRecord,
  onStop,
  onClear,
}: {
  /** Current capture phase. */
  readonly phase: VoiceCapturePhase;
  /** Elapsed time while recording or of the kept take. */
  readonly elapsedMillis: number;
  /** A failure to show, or null. */
  readonly message: string | null;
  /** True while a post is in flight. */
  readonly disabled: boolean;
  /** Starts a take. */
  readonly onRecord: () => void;
  /** Stops the current take. */
  readonly onStop: () => void;
  /** Drops the kept take. */
  readonly onClear: () => void;
}) {
  const status =
    phase === "recording"
      ? `${VOICE_MESSAGES.recording} ${formatVoiceDuration(elapsedMillis)}`
      : phase === "ready"
        ? `${VOICE_MESSAGES.ready} ${formatVoiceDuration(elapsedMillis)}`
        : null;
  return (
    <View className="gap-sm">
      {status ? (
        <Text className="text-caption text-muted">{status}</Text>
      ) : null}
      {message ? (
        <Text
          accessibilityLiveRegion="polite"
          className="text-body text-foreground"
        >
          {message}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-sm">
        {phase === "recording" ? (
          <MemoButton label={VOICE_MESSAGES.stop} onPress={onStop} />
        ) : (
          <MemoButton
            disabled={disabled}
            label={VOICE_MESSAGES.record}
            onPress={onRecord}
          />
        )}
        {phase === "ready" ? (
          <MemoButton
            disabled={disabled}
            label={VOICE_MESSAGES.clear}
            onPress={onClear}
          />
        ) : null}
      </View>
    </View>
  );
}

/**
 * A bordered action that does not compete with the post button.
 */
function MemoButton({
  label,
  onPress,
  disabled = false,
}: {
  /** Visible text. */
  readonly label: string;
  /** Called when the control is pressed. */
  readonly onPress: () => void;
  /** When true, presses are ignored. */
  readonly disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      className={`rounded-md border border-line px-md py-sm${disabled ? " opacity-50" : ""}`}
      disabled={disabled}
      onPress={onPress}
    >
      <Text className="text-body text-foreground">{label}</Text>
    </Pressable>
  );
}

/**
 * Props for one platform recorder. Age is decided before these render.
 */
type VoiceRecorderProps = Omit<VoiceMemoFieldProps, "mayRecord">;

/**
 * True when the browser refused the microphone.
 *
 * @param error - A rejection from `getUserMedia` or `MediaRecorder`.
 * @returns Whether the person should be asked to allow the microphone.
 */
function isMicrophoneDenied(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error.name === "NotAllowedError" || error.name === "SecurityError")
  );
}

/**
 * Records with `MediaRecorder` and `mimeType: "audio/mp4"`.
 */
function WebVoiceRecorder({
  disabled,
  recording,
  onRecording,
  onCaptureState,
}: VoiceRecorderProps) {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const stopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [phase, setPhase] = useState<VoiceCapturePhase>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const shownPhase: VoiceCapturePhase =
    recording === null && phase === "ready" ? "idle" : phase;

  useEffect(() => {
    return () => {
      clearWebTimers(stopTimerRef, tickRef);
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        recorder.onstop = null;
        recorder.stop();
        releaseStream(recorder);
      }
    };
  }, []);

  /** Stops the active recorder. A second call does nothing. */
  function stop(): void {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === "inactive") {
      return;
    }
    clearWebTimers(stopTimerRef, tickRef);
    recorder.stop();
  }

  /** Asks for the microphone and records until stop or 90 seconds. */
  function start(): void {
    if (disabled || phase === "recording") {
      return;
    }
    setMessage(null);
    onRecording(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setMessage(VOICE_MESSAGES.couldNotRecord);
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        const recorder = new MediaRecorder(stream, {
          mimeType: VOICE_MIME_TYPE,
        });
        chunksRef.current = [];
        recorder.ondataavailable = (event) => {
          if (event.data.size > 0) {
            chunksRef.current.push(event.data);
          }
        };
        recorder.onstop = () => {
          releaseStream(recorder);
          const durationMillis = keptRecordingDuration(
            Date.now() - startedAtRef.current,
          );
          const blob = new Blob(chunksRef.current, { type: VOICE_MIME_TYPE });
          void blob
            .arrayBuffer()
            .then((buffer) => {
              keepTake(
                { bytes: new Uint8Array(buffer), durationMillis },
                onRecording,
                onCaptureState,
                setPhase,
                setElapsed,
                setMessage,
              );
            })
            .catch(() => {
              failTake(onRecording, onCaptureState, setPhase, setMessage);
            });
        };
        recorderRef.current = recorder;
        recorder.start();
        startedAtRef.current = Date.now();
        setPhase("recording");
        onCaptureState("recording");
        setElapsed(0);
        tickRef.current = setInterval(() => {
          const next = Date.now() - startedAtRef.current;
          setElapsed(next);
          if (shouldStopRecording(next)) {
            stop();
          }
        }, 200);
        stopTimerRef.current = setTimeout(() => {
          stop();
        }, VOICE_MAX_DURATION_MS);
      })
      .catch((error: unknown) => {
        setMessage(
          isMicrophoneDenied(error)
            ? VOICE_MESSAGES.microphone
            : VOICE_MESSAGES.couldNotRecord,
        );
        setPhase("idle");
        onCaptureState("idle");
      });
  }

  /** Drops the kept take. */
  function clear(): void {
    onRecording(null);
    setPhase("idle");
    setElapsed(0);
    setMessage(null);
    onCaptureState("idle");
  }

  return (
    <VoiceMemoChrome
      disabled={disabled}
      elapsedMillis={
        shownPhase === "ready"
          ? (recording?.durationMillis ?? elapsed)
          : elapsed
      }
      message={message}
      onClear={clear}
      onRecord={start}
      onStop={stop}
      phase={shownPhase}
    />
  );
}

/**
 * Records with `expo-audio` and the `HIGH_QUALITY` preset, which is M4A/AAC.
 */
function NativeVoiceRecorder({
  disabled,
  recording,
  onRecording,
  onCaptureState,
}: VoiceRecorderProps) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder, 200);
  const [phase, setPhase] = useState<VoiceCapturePhase>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const finishing = useRef(false);
  const sawRecording = useRef(false);
  const sawShortTake = useRef(false);
  const onRecordingRef = useRef(onRecording);
  const onCaptureStateRef = useRef(onCaptureState);
  const [halt, setHalt] = useState(false);
  const shownPhase: VoiceCapturePhase =
    recording === null && phase === "ready" ? "idle" : phase;

  useEffect(() => {
    onRecordingRef.current = onRecording;
    onCaptureStateRef.current = onCaptureState;
  }, [onCaptureState, onRecording]);

  useEffect(() => {
    if (phase !== "recording") {
      sawRecording.current = false;
      sawShortTake.current = false;
      return;
    }
    if (state.isRecording) {
      sawRecording.current = true;
      if (!shouldStopRecording(state.durationMillis)) {
        sawShortTake.current = true;
      }
    }
    const limitReached =
      sawShortTake.current && shouldStopRecording(state.durationMillis);
    const nativeStopped = sawRecording.current && !state.isRecording;
    if (!halt && !limitReached && !nativeStopped) {
      return;
    }
    if (finishing.current) {
      return;
    }
    finishing.current = true;
    void finishNativeRecording(recorder, state.durationMillis)
      .then((take) => {
        if (take === null) {
          failTake(
            onRecordingRef.current,
            onCaptureStateRef.current,
            setPhase,
            setMessage,
          );
          finishing.current = false;
          return;
        }
        onRecordingRef.current(take);
        setPhase("ready");
        onCaptureStateRef.current("ready");
        setMessage(null);
      })
      .catch(() => {
        failTake(
          onRecordingRef.current,
          onCaptureStateRef.current,
          setPhase,
          setMessage,
        );
        finishing.current = false;
      });
  }, [halt, phase, recorder, state.durationMillis, state.isRecording]);

  useEffect(() => {
    return () => {
      releaseRecorderOnUnmount(recorder);
    };
  }, [recorder]);

  /** Asks for the microphone and records until stop or 90 seconds. */
  function start(): void {
    if (disabled || phase === "recording") {
      return;
    }
    setMessage(null);
    onRecording(null);
    finishing.current = false;
    setHalt(false);
    AudioModule.requestRecordingPermissionsAsync()
      .then(async (permission) => {
        if (!permission.granted) {
          setMessage(VOICE_MESSAGES.microphone);
          return;
        }
        await setAudioModeAsync({
          playsInSilentMode: true,
          allowsRecording: true,
          shouldRouteThroughEarpiece: false,
        });
        await recorder.prepareToRecordAsync();
        recorder.record({ forDuration: VOICE_MAX_DURATION_SECONDS });
        setPhase("recording");
        onCaptureState("recording");
      })
      .catch(() => {
        setMessage(VOICE_MESSAGES.couldNotRecord);
        setPhase("idle");
        onCaptureState("idle");
      });
  }

  /** Asks the effect to stop and keep the take. */
  function stop(): void {
    setHalt(true);
  }

  /** Drops the kept take. */
  function clear(): void {
    onRecording(null);
    setPhase("idle");
    setMessage(null);
    finishing.current = false;
    onCaptureState("idle");
  }

  const elapsed =
    shownPhase === "ready"
      ? (recording?.durationMillis ?? 0)
      : state.durationMillis;

  return (
    <VoiceMemoChrome
      disabled={disabled}
      elapsedMillis={elapsed}
      message={message}
      onClear={clear}
      onRecord={start}
      onStop={stop}
      phase={shownPhase}
    />
  );
}

/**
 * Stops a native recording when the control unmounts.
 * The screen is gone, so a failed stop cannot be shown.
 *
 * @param recorder - The recorder this control owns.
 */
function releaseRecorderOnUnmount(
  recorder: ReturnType<typeof useAudioRecorder>,
): void {
  if (!recorder.isRecording) {
    return;
  }
  void recorder.stop().then(
    () => undefined,
    () => undefined,
  );
}

/**
 * Stops the native recorder when it is still running, then reads the file.
 *
 * @param recorder - The prepared recorder.
 * @param elapsedMillis - Last duration reported before stop.
 * @returns The take, or null when the file cannot be kept.
 */
async function finishNativeRecording(
  recorder: ReturnType<typeof useAudioRecorder>,
  elapsedMillis: number,
): Promise<VoiceRecording | null> {
  if (recorder.isRecording) {
    await recorder.stop();
  }
  await setAudioModeAsync({
    playsInSilentMode: true,
    allowsRecording: false,
    shouldRouteThroughEarpiece: false,
  });
  const uri = recorder.uri;
  if (uri === null) {
    return null;
  }
  const response = await fetch(uri);
  if (!response.ok) {
    return null;
  }
  const take = {
    bytes: new Uint8Array(await response.arrayBuffer()),
    durationMillis: keptRecordingDuration(
      recorder.getStatus().durationMillis || elapsedMillis,
    ),
  };
  return isAcceptableRecording(take) ? take : null;
}

/**
 * Keeps a take that passes the size and duration rules.
 *
 * @param take - Bytes and length from the recorder.
 * @param onRecording - Stores the take on the composer.
 * @param onCaptureState - Tells the composer whether a take is in progress.
 * @param setPhase - Moves the control to ready or idle.
 * @param setElapsed - Shows the kept length.
 * @param setMessage - Shows a failure.
 */
function keepTake(
  take: VoiceRecording,
  onRecording: (recording: VoiceRecording | null) => void,
  onCaptureState: (phase: VoiceCapturePhase) => void,
  setPhase: (phase: VoiceCapturePhase) => void,
  setElapsed: (elapsed: number) => void,
  setMessage: (message: string | null) => void,
): void {
  if (!isAcceptableRecording(take)) {
    failTake(onRecording, onCaptureState, setPhase, setMessage);
    return;
  }
  onRecording(take);
  setElapsed(take.durationMillis);
  setPhase("ready");
  onCaptureState("ready");
  setMessage(null);
}

/**
 * Drops a take the composer cannot post.
 *
 * @param onRecording - Clears the composer's take.
 * @param onCaptureState - Tells the composer the take is no longer in progress.
 * @param setPhase - Returns the control to idle.
 * @param setMessage - Shows the record failure.
 */
function failTake(
  onRecording: (recording: VoiceRecording | null) => void,
  onCaptureState: (phase: VoiceCapturePhase) => void,
  setPhase: (phase: VoiceCapturePhase) => void,
  setMessage: (message: string | null) => void,
): void {
  onRecording(null);
  setPhase("idle");
  onCaptureState("idle");
  setMessage(VOICE_MESSAGES.couldNotRecord);
}

/**
 * Stops the microphone tracks for a web recording.
 *
 * @param recorder - The recorder that owns the stream.
 */
function releaseStream(recorder: MediaRecorder): void {
  for (const track of recorder.stream.getTracks()) {
    track.stop();
  }
}

/**
 * Clears the web stop timer and the elapsed-time tick.
 *
 * @param stopTimerRef - The 90 second timer.
 * @param tickRef - The elapsed-time interval.
 */
function clearWebTimers(
  stopTimerRef: { current: ReturnType<typeof setTimeout> | null },
  tickRef: { current: ReturnType<typeof setInterval> | null },
): void {
  if (stopTimerRef.current !== null) {
    clearTimeout(stopTimerRef.current);
    stopTimerRef.current = null;
  }
  if (tickRef.current !== null) {
    clearInterval(tickRef.current);
    tickRef.current = null;
  }
}
