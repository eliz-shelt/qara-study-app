import { useRef, useState } from "react";
import { Pressable, Text } from "react-native";
import {
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
} from "expo-audio";

import { createVoicePlaybackUrl } from "./api";
import { shouldRestartVoicePlayback, VOICE_MESSAGES } from "./model/voice-memo";

/**
 * Plays one voice memo from a signed URL. The path is not a user id.
 */
export function VoicePlayer({ audioPath }: { readonly audioPath: string }) {
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const loaded = useRef(false);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const visibleMessage =
    message ?? (status.error ? VOICE_MESSAGES.couldNotPlay : null);

  /** Loads the memo when needed, then plays or pauses it. */
  function onPress(): void {
    if (status.playing) {
      player.pause();
      return;
    }
    setMessage(null);
    setBusy(true);
    void playMemo(player, audioPath, loaded)
      .then((played) => {
        if (!played) {
          setMessage(VOICE_MESSAGES.couldNotPlay);
        }
      })
      .catch(() => {
        setMessage(VOICE_MESSAGES.couldNotPlay);
      })
      .finally(() => {
        setBusy(false);
      });
  }

  const label = status.playing ? VOICE_MESSAGES.pause : VOICE_MESSAGES.play;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: busy }}
        disabled={busy}
        onPress={onPress}
      >
        <Text className="text-body text-accent">{label}</Text>
      </Pressable>
      {visibleMessage ? (
        <Text
          accessibilityLiveRegion="polite"
          className="text-body text-foreground"
        >
          {visibleMessage}
        </Text>
      ) : null}
    </>
  );
}

/**
 * Prepares playback and starts the player.
 *
 * @param player - The player owned by this control.
 * @param audioPath - Object path stored on the post or reply.
 * @param loaded - True after a URL has been attached.
 * @returns Whether playback started.
 */
async function playMemo(
  player: ReturnType<typeof useAudioPlayer>,
  audioPath: string,
  loaded: { current: boolean },
): Promise<boolean> {
  await setAudioModeAsync({
    playsInSilentMode: true,
    allowsRecording: false,
    shouldRouteThroughEarpiece: false,
  });
  const current = player.currentStatus;
  if (loaded.current && current.isLoaded) {
    if (
      shouldRestartVoicePlayback({
        currentTime: current.currentTime,
        duration: current.duration,
        didJustFinish: current.didJustFinish,
      })
    ) {
      await player.seekTo(0);
    }
    player.play();
    return true;
  }
  const url = await createVoicePlaybackUrl(audioPath);
  if (url === null) {
    return false;
  }
  loaded.current = true;
  player.replace(url);
  player.play();
  return true;
}
