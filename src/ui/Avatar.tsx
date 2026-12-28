import { StyleSheet, View } from "./primitives";
import { Text } from "./Text";
import { color, radius } from "./theme";

/** The first letters of a name. The name itself is next to it. */
export function Avatar({ name }: { name: string }) {
  const words = name.split(/\s+/).filter((word) => /^[\p{L}\p{N}]/u.test(word));
  const letters = words.slice(0, 2).map((word) => Array.from(word)[0]!.toUpperCase());
  return (
    <View aria-hidden style={styles.circle}>
      <Text variant="label" tone="accent">
        {letters.join("") || "–"}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.accentSoft,
  },
});
