import { Text, View } from "react-native";

import { Button } from "../../src/components/button";

/**
 * Signed-out placeholder shown at `/` until auth exists.
 */
export default function IndexScreen() {
  return (
    <View className="flex-1 items-center justify-center bg-background px-lg">
      <Text className="text-display text-foreground">Qara</Text>
      <Text className="text-body text-muted mt-sm">
        Bible study for small groups
      </Text>
      <View className="mt-lg">
        <Button label="Continue" onPress={() => undefined} />
      </View>
    </View>
  );
}
