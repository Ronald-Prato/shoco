import type { ReactNode } from "react";
import { ScrollView, StyleSheet } from "./primitives";
import { space } from "./theme";

/** One scrolls to the sides inside another one that goes up and down. */
export function Pan({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ScrollView style={styles.desk} aria-label={label}>
      <ScrollView horizontal contentContainerStyle={styles.wide}>
        {children}
      </ScrollView>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  desk: { flex: 1 },
  wide: { minWidth: "100%", padding: space.md },
});
