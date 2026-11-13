import { isTeen } from "../../../lib/age";
import { parseBoundedText } from "./session-comments";
import type { CommentBodyResult } from "./session-comments";

/**
 * Longest voice memo the recorder keeps, in milliseconds.
 * Decision 013: the recorder stops at 90 seconds and keeps the take.
 */
export const VOICE_MAX_DURATION_MS = 90_000;

/**
 * Same limit in seconds, for the native recorder's `forDuration` option.
 */
export const VOICE_MAX_DURATION_SECONDS = VOICE_MAX_DURATION_MS / 1000;

/**
 * Largest object the voice bucket accepts. Matches the storage file size limit.
 */
export const MAX_VOICE_BYTES = 3 * 1024 * 1024;

/**
 * AAC in an MP4 container. The bucket allows only this type.
 */
export const VOICE_MIME_TYPE = "audio/mp4";

/**
 * Private bucket that stores voice memos.
 */
export const VOICE_BUCKET = "voice";

/**
 * How long a playback URL stays valid, in seconds.
 */
export const VOICE_PLAYBACK_URL_SECONDS = 3600;

/**
 * How close to the end, in seconds, still counts as finished.
 * The native player reports the end, then clears its finished flag.
 */
const VOICE_END_TOLERANCE_SECONDS = 0.05;

/**
 * Messages the recorder and player show.
 */
export const VOICE_MESSAGES = {
  unavailable:
    "Voice memos are not available in this browser. Write a comment instead.",
  record: "Record",
  stop: "Stop",
  clear: "Remove voice memo",
  ready: "Voice memo ready.",
  recording: "Recording…",
  microphone: "Allow the microphone to record a voice memo.",
  couldNotRecord: "Could not record that voice memo. Try again.",
  couldNotPlay: "Could not play that voice memo. Try again.",
  play: "Play voice memo",
  pause: "Pause voice memo",
} as const;

/**
 * Whether the record control is shown.
 * Web records only when the browser can produce `audio/mp4`.
 */
export type VoiceRecordingOffer =
  | { readonly kind: "record" }
  | { readonly kind: "text-only"; readonly message: string };

/**
 * A finished take ready to upload. Bytes are AAC in an MP4 container.
 */
export type VoiceRecording = {
  /** File bytes. */
  readonly bytes: Uint8Array;
  /** Length of the take, at most {@link VOICE_MAX_DURATION_MS}. */
  readonly durationMillis: number;
};

/**
 * Text, a voice memo, or both, ready to store. A voice-only body is empty.
 */
export type DiscussionContent =
  | {
      readonly ok: true;
      readonly body: string;
      readonly recording: VoiceRecording | null;
    }
  | { readonly ok: false; readonly message: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Decides whether to show the record control.
 * Native always records M4A. Web records only when `audio/mp4` is supported.
 *
 * @param platform - `web` uses `MediaRecorder`. Anything else uses `expo-audio`.
 * @param webMp4Supported - Result of `MediaRecorder.isTypeSupported("audio/mp4")`.
 * @returns The control to show, or the text-only fallback.
 */
export function voiceRecordingOffer(
  platform: "web" | "native",
  webMp4Supported: boolean,
): VoiceRecordingOffer {
  if (platform === "native" || webMp4Supported) {
    return { kind: "record" };
  }
  return { kind: "text-only", message: VOICE_MESSAGES.unavailable };
}

/**
 * True when this member may see the record control.
 * Teens use typed text only. A missing or invalid birthdate hides the control
 * until age is known. The database still rejects a non-adult upload.
 *
 * @param birthdate - The signed-in member's birthdate, or null while it is unknown.
 * @param today - Comparison date. Defaults to now.
 * @returns Whether the record control is shown.
 */
export function mayRecordVoice(
  birthdate: string | null,
  today: Date = new Date(),
): boolean {
  if (birthdate === null || birthdate.trim() === "") {
    return false;
  }
  try {
    return !isTeen(birthdate, today);
  } catch {
    return false;
  }
}

/**
 * True when the recorder must stop and keep the take.
 *
 * @param durationMillis - Elapsed recording time.
 * @returns Whether the limit has been reached.
 */
export function shouldStopRecording(durationMillis: number): boolean {
  return durationMillis >= VOICE_MAX_DURATION_MS;
}

/**
 * Caps a measured length at the 90 second limit.
 *
 * @param durationMillis - Elapsed time from the recorder.
 * @returns A non-negative length no greater than the limit, or 0 when unusable.
 */
export function keptRecordingDuration(durationMillis: number): number {
  if (!Number.isFinite(durationMillis) || durationMillis <= 0) {
    return 0;
  }
  return Math.min(VOICE_MAX_DURATION_MS, Math.floor(durationMillis));
}

/**
 * True when a take can be stored: non-empty, within the size limit, and at most 90 seconds.
 *
 * @param recording - The take to check.
 * @returns Whether the database and the bucket would accept it.
 */
export function isAcceptableRecording(recording: VoiceRecording): boolean {
  return (
    recording.bytes.byteLength > 0 &&
    recording.bytes.byteLength <= MAX_VOICE_BYTES &&
    recording.durationMillis > 0 &&
    recording.durationMillis <= VOICE_MAX_DURATION_MS &&
    Number.isInteger(recording.durationMillis)
  );
}

/**
 * Minutes and seconds for the recording timer, capped at 1:30.
 *
 * @param durationMillis - Elapsed time.
 * @returns A `m:ss` label.
 */
export function formatVoiceDuration(durationMillis: number): string {
  const totalSeconds = Math.floor(keptRecordingDuration(durationMillis) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

/**
 * The storage path for one post or reply: `{study}/{session}/{id}.m4a`.
 * Ids are lowercased so the path matches the database helper.
 *
 * @param studyId - Study that owns the session.
 * @param sessionId - Session that owns the post.
 * @param ownerId - Post or reply id.
 * @returns The object name, or null when an id is not a UUID.
 */
const STORED_VOICE_PATH =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.m4a$/;

/**
 * True when a path is exactly one voice object for a post or reply.
 *
 * @param path - `audio_path` from a row.
 * @returns Whether playback or deletion may use it.
 */
export function isStoredVoicePath(path: string): boolean {
  return STORED_VOICE_PATH.test(path);
}

/**
 * The storage path for one post or reply: `{study}/{session}/{id}.m4a`.
 * Ids are lowercased so the path matches the database helper.
 *
 * @param studyId - Study that owns the session.
 * @param sessionId - Session that owns the post.
 * @param ownerId - Post or reply id.
 * @returns The object name, or null when an id is not a UUID.
 */
export function voiceObjectPath(
  studyId: string,
  sessionId: string,
  ownerId: string,
): string | null {
  const study = normalizeUuid(studyId);
  const session = normalizeUuid(sessionId);
  const owner = normalizeUuid(ownerId);
  if (study === null || session === null || owner === null) {
    return null;
  }
  return `${study}/${session}/${owner}.m4a`;
}

/**
 * Where playback is, in seconds.
 */
export type VoicePlaybackPosition = {
  /** Position reported by the player. */
  readonly currentTime: number;
  /** Length of the memo, or 0 when it is still unknown. */
  readonly duration: number;
  /** True on the single update that reports the end. */
  readonly didJustFinish: boolean;
};

/**
 * True when Play must start from the beginning.
 * A finished memo stays at the end, and play there does not restart it.
 *
 * @param position - The player's latest position.
 * @returns Whether to seek to the start before playing.
 */
export function shouldRestartVoicePlayback(
  position: VoicePlaybackPosition,
): boolean {
  if (position.didJustFinish) {
    return true;
  }
  const { currentTime, duration } = position;
  if (
    !Number.isFinite(currentTime) ||
    !Number.isFinite(duration) ||
    duration <= 0 ||
    currentTime <= 0
  ) {
    return false;
  }
  return duration - currentTime <= VOICE_END_TOLERANCE_SECONDS;
}

/**
 * A new row id for a voice memo, or null when the platform cannot make one.
 * Web uses `crypto.randomUUID`. Expo Go does not provide that method, so the
 * native `expo.uuidv4` generator is next, then `crypto.getRandomValues`.
 *
 * @returns A lowercase UUID.
 */
export function newVoiceOwnerId(): string | null {
  return (
    readCryptoOwnerId() ??
    readExpoOwnerId() ??
    uuidFromBytes(readRandomBytes(16))
  );
}

/**
 * A UUID from `crypto.randomUUID`. A missing or throwing method is skipped.
 *
 * @returns A lowercase UUID, or null.
 */
function readCryptoOwnerId(): string | null {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi === undefined || typeof cryptoApi.randomUUID !== "function") {
    return null;
  }
  try {
    return normalizeUuid(cryptoApi.randomUUID());
  } catch {
    return null;
  }
}

/**
 * A UUID from Expo's native generator. Called directly, because the native
 * function is not a `crypto` method.
 *
 * @returns A lowercase UUID, or null when Expo has no generator.
 */
function readExpoOwnerId(): string | null {
  const uuidv4 = readExpoUuid();
  if (uuidv4 === undefined) {
    return null;
  }
  try {
    return normalizeUuid(uuidv4());
  } catch {
    return null;
  }
}

/**
 * Expo's native UUID, installed on `globalThis.expo` by expo-modules-core.
 *
 * @returns The generator, or null outside Expo.
 */
function readExpoUuid(): (() => string) | undefined {
  const host = globalThis as { expo?: { uuidv4?: () => string } };
  const uuidv4 = host.expo?.uuidv4;
  return typeof uuidv4 === "function" ? uuidv4 : undefined;
}

/**
 * Sixteen random bytes from Web Crypto, or null when it is unavailable.
 *
 * @param length - How many bytes to fill.
 * @returns The bytes, or null.
 */
function readRandomBytes(length: number): Uint8Array | null {
  const cryptoApi = globalThis.crypto;
  if (
    cryptoApi === undefined ||
    typeof cryptoApi.getRandomValues !== "function"
  ) {
    return null;
  }
  try {
    const bytes = new Uint8Array(length);
    cryptoApi.getRandomValues(bytes);
    return bytes;
  } catch {
    return null;
  }
}

/**
 * Formats 16 random bytes as a lowercase UUID version 4.
 *
 * @param bytes - Raw randomness, or null.
 * @returns The id, or null when there are not 16 bytes.
 */
function uuidFromBytes(bytes: Uint8Array | null): string | null {
  if (bytes === null || bytes.length !== 16) {
    return null;
  }
  const value = Uint8Array.from(bytes);
  value[6] = (value[6] & 0x0f) | 0x40;
  value[8] = (value[8] & 0x3f) | 0x80;
  const hex = Array.from(value, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return normalizeUuid(
    `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`,
  );
}

/**
 * Accepts text, a voice memo, or both.
 * A voice-only post stores an empty body, which the database allows.
 *
 * @param value - Text from the field.
 * @param recording - A finished take, or null for text only.
 * @param messages - What to show when the text is empty or too long.
 * @returns The body to store and the take to upload, or a message.
 */
export function parseDiscussionContent(
  value: string,
  recording: VoiceRecording | null,
  messages: { readonly empty: string; readonly tooLong: string },
): DiscussionContent {
  if (recording !== null && !isAcceptableRecording(recording)) {
    return { ok: false, message: VOICE_MESSAGES.couldNotRecord };
  }
  if (recording !== null && value.trim().length === 0) {
    return { ok: true, body: "", recording };
  }
  const parsed: CommentBodyResult = parseBoundedText(value, messages);
  if (!parsed.ok) {
    return parsed;
  }
  return { ok: true, body: parsed.body, recording };
}

/**
 * Lowercases a UUID, or returns null when the value is not one.
 *
 * @param value - An id from the route or from `crypto.randomUUID`.
 * @returns The lowercase id, or null.
 */
function normalizeUuid(value: string): string | null {
  const id = value.trim().toLowerCase();
  return UUID.test(id) ? id : null;
}
