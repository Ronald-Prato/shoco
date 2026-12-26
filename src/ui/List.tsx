import { type Href, Link } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { stagger } from "motion/react-sync";
import type { WebState } from "./Button";
import { BEAT, fade, MotionView, press } from "./motion";
import { color, radius, space } from "./theme";

const LIST = { shown: { transition: { delayChildren: stagger(BEAT / 2) } } };
const ROW = { hidden: { opacity: 0, y: 12 }, shown: { opacity: 1, y: 0 } };

/** Rows separated by hairlines, that come in one after the other. */
export function List({ label, children }: { label: string; children: ReactNode }) {
  return (
    <MotionView
      role="list"
      aria-label={label}
      style={styles.list}
      initial="hidden"
      animate="shown"
      variants={LIST}
    >
      {children}
    </MotionView>
  );
}

type RowProps = {
  /** Opens a page. Use `onPress` for anything else. */
  href?: Href;
  onPress?: () => void;
  children: ReactNode;
  /** Controls at the end of the row, outside the pressable area. */
  after?: ReactNode;
};

export function ListRow({ href, onPress, children, after }: RowProps) {
  const body = (
    <Pressable
      {...press("row")}
      role={href ? "link" : onPress ? "button" : undefined}
      disabled={!href && !onPress}
      onPress={onPress}
      style={styles.press}
    >
      {(state: WebState) => (
        <>
          <View style={[styles.hover, (state.hovered || state.pressed) && styles.hovered]} />
          {children}
        </>
      )}
    </Pressable>
  );
  return (
    <MotionView role="listitem" style={styles.row} variants={ROW}>
      {href ? (
        <Link href={href} asChild>
          {body}
        </Link>
      ) : (
        body
      )}
      {after}
    </MotionView>
  );
}

const styles = StyleSheet.create({
  list: { borderTopWidth: 1, borderTopColor: color.line },
  row: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: color.line,
  },
  press: {
    flex: 1,
    minWidth: 0,
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    gap: space.lg,
    paddingVertical: space.md,
  },
  hover: {
    position: "absolute",
    top: 4,
    bottom: 4,
    left: -space.md,
    right: -space.md,
    borderRadius: radius.md,
    backgroundColor: color.canvas,
    opacity: 0,
    ...fade,
  },
  hovered: { opacity: 1 },
});
