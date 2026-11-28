import { Stack } from "expo-router";

import { ArrivalGuide } from "../../src/features/guides/arrival-guide";
import { SeenGuidesProvider } from "../../src/features/guides/seen-guides";

/**
 * First screen after sign-in. Without this, Expo Router opens `activity`,
 * the alphabetically first file in this group.
 */
// Expo Router requires this export name.
// eslint-disable-next-line @typescript-eslint/naming-convention
export const unstable_settings = {
  anchor: "studies",
};

/**
 * Navigator for screens that require a session. The root guard mounts it only while signed in.
 */
export default function AppLayout() {
  return (
    <SeenGuidesProvider>
      <Stack screenOptions={{ headerShown: false }} />
      <ArrivalGuide />
    </SeenGuidesProvider>
  );
}
