import type { ReactNode } from "react";
import { StyleSheet, View } from "@/ui/primitives";
import { color, radius, space } from "@/ui/theme";

/** The surface under a receipt, so that white paper stands out. */
export function Desk({ children }: { children: ReactNode }) {
  return <View style={styles.desk}>{children}</View>;
}

const styles = StyleSheet.create({
  desk: {
    gap: space.lg,
    paddingVertical: space.xl,
    paddingHorizontal: space.md,
    borderRadius: radius.lg,
    backgroundColor: color.canvas,
  },
});
