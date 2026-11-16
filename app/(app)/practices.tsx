import { useRouter, type Href } from "expo-router";
import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "../../src/components/button";
import { ScreenHeader } from "../../src/components/screen-header";
import { STUDIES_PATH } from "../../src/features/studies/model/study-membership";

/**
 * P2 practices stub at `/practices`. Studies is the way back into the app.
 */
export default function PracticesScreen() {
  const router = useRouter();

  /** Opens the studies list. */
  function onStudies(): void {
    const href: unknown = STUDIES_PATH;
    router.replace(href as Href);
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScreenHeader title="Practices" />
      <View className="flex-1 items-center justify-center px-lg">
        <View className="w-full max-w-xl items-center gap-md">
          <Text className="text-body text-muted text-center">Coming soon.</Text>
          <Button label="Studies" onPress={onStudies} />
        </View>
      </View>
    </SafeAreaView>
  );
}
