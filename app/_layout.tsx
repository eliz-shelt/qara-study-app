import "../global.css";

import { Stack } from "expo-router";

/**
 * Root navigator for the app.
 */
export default function RootLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
