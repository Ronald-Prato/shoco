import type { ReactNode } from "react";
import { StyleSheet, View } from "@/ui/primitives";
import { MotionView } from "@/ui/motion";
import { Text } from "@/ui/Text";
import { color, radius, space } from "@/ui/theme";

/** A raised sheet with one subject. It comes up when the page is scrolled to it. */
export function Card({
  title,
  text,
  children,
}: {
  title: string;
  text?: string;
  children: ReactNode;
}) {
  return (
    <MotionView
      role="region"
      aria-label={title}
      style={styles.card}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
    >
      <View>
        <Text variant="heading" level={2}>
          {title}
        </Text>
        {text ? (
          <Text variant="small" tone="muted">
            {text}
          </Text>
        ) : null}
      </View>
      {children}
    </MotionView>
  );
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 400,
    minWidth: 0,
    gap: space.lg,
    padding: space.xl - 4,
    borderRadius: radius.xl,
    backgroundColor: color.mistCard,
    boxShadow: `inset 0 1px 0 ${color.mistShine}, 0 14px 34px rgba(20, 52, 86, 0.10)`,
  },
});
