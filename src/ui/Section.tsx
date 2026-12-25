import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "./Text";
import { space } from "./theme";

/** A titled group of related controls. */
export function Section({
  title,
  text,
  children,
}: {
  title: string;
  text?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <Text variant="heading" level={2}>
          {title}
        </Text>
        {text ? <Text tone="muted">{text}</Text> : null}
      </View>
      {children}
    </View>
  );
}

/** Fields side by side that wrap on narrow screens. */
export function Row({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

/** One field in a Row. `basis` is the width below which the row wraps. */
export function Column({ children, basis = 200 }: { children: ReactNode; basis?: number }) {
  return (
    <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: basis, minWidth: 0 }}>{children}</View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.lg },
  head: { gap: space.xs },
  row: { flexDirection: "row", flexWrap: "wrap", gap: space.lg },
});
