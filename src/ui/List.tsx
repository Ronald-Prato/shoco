import type { Href } from "expo-router";
import type { ReactNode } from "react";
import { Link } from "./Link";
import { Pressable, StyleSheet, View } from "./primitives";
import type { WebState } from "./Button";
import { BEAT, fade, MotionView, press, stagger } from "./motion";
import { color, radius, shadow, space } from "./theme";

const LIST = { shown: { transition: { delayChildren: stagger(BEAT / 2) } } };
const ROW = { hidden: { opacity: 0, y: 12 }, shown: { opacity: 1, y: 0 } };

/** A card of rows separated by hairlines, that come in one after the other. */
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
          <View
            style={[
              styles.hover,
              (state.hovered || state.pressed) && (href || onPress) ? styles.hovered : null,
            ]}
          />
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
  list: {
    borderRadius: radius.lg,
    backgroundColor: color.surface,
    boxShadow: shadow.card,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    // The first one is cut by the edge of the card.
    borderTopWidth: 1,
    borderTopColor: color.line,
    marginTop: -1,
  },
  press: {
    flex: 1,
    minWidth: 0,
    minHeight: 66,
    flexDirection: "row",
    alignItems: "center",
    gap: space.lg,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
  },
  hover: {
    position: "absolute",
    inset: 0,
    backgroundColor: color.tint,
    opacity: 0,
    ...fade,
  },
  hovered: { opacity: 1 },
});
