import { StyleSheet, View } from "./primitives";
import { color, radius, shadow } from "./theme";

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
    boxShadow: shadow.floating,
  },
});
