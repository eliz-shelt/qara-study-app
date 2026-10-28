import { Stack } from "expo-router";

/**
 * Navigator for the signed-out entry screens.
 */
export default function PublicLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
