import type { ReactNode } from "react";
import { Card } from "./Card";
import { StyleSheet, View } from "./primitives";
import { Text } from "./Text";
import { space } from "./theme";

/** A card with related controls, and a title. */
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
    <Card>
      <View style={styles.head}>
        <Text variant="heading" level={2}>
          {title}
        </Text>
        {text ? <Text tone="muted">{text}</Text> : null}
      </View>
      {children}
    </Card>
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
  head: { gap: space.xs },
  row: { flexDirection: "row", flexWrap: "wrap", gap: space.lg },
});
