import { Stack } from "expo-router";

/**
 * First screen after sign-in. Without this, Expo Router opens `practices`,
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
  return <Stack screenOptions={{ headerShown: false }} />;
}
