import { Stack } from "expo-router";

/**
 * Navigator for screens that require a session. The root guard mounts it only while signed in.
 */
export default function AppLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
