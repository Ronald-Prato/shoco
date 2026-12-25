import { type Href, Link } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { WebState } from "./Button";
import { color, radius, space } from "./theme";

/** Rows separated by hairlines. */
export function List({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View role="list" aria-label={label} style={styles.list}>
      {children}
    </View>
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
      role={href ? "link" : onPress ? "button" : undefined}
      disabled={!href && !onPress}
      onPress={onPress}
      style={styles.press}
    >
      {(state: WebState) => (
        <>
          {state.hovered || state.pressed ? <View style={styles.hover} /> : null}
          {children}
        </>
      )}
    </Pressable>
  );
  return (
    <View role="listitem" style={styles.row}>
      {href ? (
        <Link href={href} asChild>
          {body}
        </Link>
      ) : (
        body
      )}
      {after}
    </View>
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
  },
});
