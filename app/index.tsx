import { StyleSheet, Text, View } from "react-native";

/**
 * Signed-out placeholder shown at `/` until auth exists.
 */
export default function IndexScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Qara</Text>
      <Text style={styles.subtitle}>Bible study for small groups</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 32,
    fontWeight: "600",
  },
  subtitle: {
    marginTop: 8,
    fontSize: 16,
  },
});
