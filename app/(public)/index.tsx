import { useRouter } from "expo-router";
import { Text, View } from "react-native";

import { Button } from "../../src/components/button";

/**
 * Signed-out home. Account creation starts at sign-up.
 */
export default function IndexScreen() {
  const router = useRouter();

  return (
    <View className="flex-1 items-center justify-center bg-background px-lg">
      <Text className="text-display text-foreground">Qara</Text>
      <Text className="text-body text-muted mt-sm text-center">
        Bible study for small groups
      </Text>
      <View className="mt-lg">
        <Button label="Sign up" onPress={() => router.push("/sign-up")} />
      </View>
    </View>
  );
}
