import type { ReactNode } from "react";
import { StyleSheet, View } from "./primitives";
import { color, space } from "./theme";

/** Scrolls in every direction. */
export function Pan({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.desk} tabIndex={0} aria-label={label} role="region">
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  desk: {
    flex: 1,
    minHeight: 0,
    overflow: "scroll",
    padding: space.md,
    backgroundColor: color.canvas,
  },
});
