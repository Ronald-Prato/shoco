import { StyleSheet, View } from "./primitives";
import { color, radius } from "./theme";

/** Android only blurs what is behind at a cost, so here it is a solid one. */
export function Glass() {
  return <View aria-hidden style={styles.glass} />;
}

const styles = StyleSheet.create({
  glass: {
    position: "absolute",
    inset: 0,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.raised,
    boxShadow: "0 2px 6px rgba(19, 33, 30, 0.10), 0 12px 32px rgba(19, 33, 30, 0.18)",
  },
});
