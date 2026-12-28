import type { ReactNode } from "react";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "./primitives";
import { color, radius, shadow, space } from "./theme";

/** Between the edge of a card and what is in it. */
export const CARD_INSET = space.xl - 4;

/** What belongs together, raised over the sheet of a page. */
export function Card({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    gap: space.lg,
    padding: CARD_INSET,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
    boxShadow: shadow.card,
  },
});
