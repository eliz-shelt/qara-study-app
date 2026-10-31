# 013 — Voice format

## Context

`plan.md` 6.2 lets adults attach a voice memo to a comment, question, or reply. Web `MediaRecorder` can produce WebM/Opus or MP4/AAC depending on the browser, and iOS playback of WebM is unreliable (`fixes.md` step 29, finding P4).

The spike on branch `spike/voice` recorded 10 seconds on each platform and uploaded to a temporary private bucket. Elizabeth played every file on Chrome, Safari, and iOS Expo Go on Oct 30, 2026. Android was not tested (school version: only evaluator platforms).

`MediaRecorder.isTypeSupported` returned `true` for `audio/mp4`, `audio/webm;codecs=opus`, and `audio/webm` on both Chrome and Safari.

| Recorded on | Format  | Plays on Chrome | Plays on Safari | Plays on iOS Expo Go |
| ----------- | ------- | --------------- | --------------- | -------------------- |
| Chrome      | MP4/AAC | Yes             | Yes             | Yes                  |
| Chrome      | WebM    | Yes             | Yes             | **No**               |
| Safari      | MP4/AAC | Yes             | Yes             | Yes                  |
| Safari      | WebM    | Yes             | Yes             | **No**               |
| iOS Expo Go | M4A/AAC | Yes             | Yes             | Yes                  |

## Options

1. **Recommended:** AAC in an MP4 container (`.m4a`) on every platform.
2. Record whatever the browser prefers and transcode on the server. Needs a transcoding service the project does not have.
3. Record WebM on web and M4A on native, and refuse to play WebM on iOS. Some members could not hear some memos.

## Decision

Option 1. Every voice memo is `audio/mp4` (AAC), stored with the extension `.m4a`.

- **Maximum duration:** 90 seconds. The recorder stops at the limit and keeps the recording.
- **Native:** `expo-audio` with the `HIGH_QUALITY` preset, which records M4A/AAC on iOS.
- **Web:** `MediaRecorder` with `mimeType: "audio/mp4"`. The recorder checks `MediaRecorder.isTypeSupported("audio/mp4")` before it shows the record control.
- **Web fallback:** when `audio/mp4` is unsupported, hide the record control and show "Voice memos are not available in this browser. Write a comment instead." Do not record WebM, because iOS members cannot play it. Playback stays available.
- **Storage:** the bucket validates uploads as `audio/mp4`. The object path uses `.m4a` (`plan.md` 6.1).

## Consequences

- One format means one playback path and no transcoding.
- Browsers without MP4 recording cannot record. Chrome and Safari both support it today.
- Android is untested. Verify M4A recording and playback on Android before an evaluator uses it.
- The `expo-audio` dependency lands in `plan.md` 6.2, not before.
