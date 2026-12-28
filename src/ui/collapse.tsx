/** How the night of a page folds into a bar while the page is read down. */
import { type ReactNode, useCallback, useMemo, useRef, useState } from "react";
import type { Frames } from "./motion";
import { type StyleProp, View, type ViewStyle } from "./primitives";
import { onNight } from "./theme";

/** How far the page is scrolled, and how far it scrolls until only the bar is left. */
export type Fold = { y: number; end: number };

export type Collapse = ReturnType<typeof useCollapse>["collapse"];

/** `bar` is what stays in sight, in pixels. */
export function useCollapse(bar: number) {
  const [end, setEnd] = useState(0);
  const fold = useRef<Fold>({ y: 0, end: 0 });
  const [shows] = useState(() => new Set<(fold: Fold) => void>());
  const show = useCallback(
    (change: Partial<Fold>) => {
      fold.current = { ...fold.current, ...change };
      shows.forEach((place) => place(fold.current));
    },
    [shows],
  );
  const frames = useMemo<Frames<Fold>>(
    () => ({
      now: () => fold.current,
      watch: (place) => {
        shows.add(place);
        return () => void shows.delete(place);
      },
    }),
    [shows],
  );
  const collapse = {
    frames,
    end,
    onScroll: (y: number) => show({ y: Math.max(0, y) }),
    /** How tall the night is before it folds. */
    onHeight: (height: number) => {
      const next = Math.max(0, height - bar);
      setEnd(next);
      show({ end: next });
    },
  };
  /** The scroller is for the ScrollView of the page. */
  return { scroller: undefined, collapse };
}

/** The night. It scrolls with the page until only its last part is left, and stays there. */
export function FoldingView({
  collapse,
  style,
  children,
}: {
  collapse: Collapse;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  return (
    <View
      {...onNight}
      onLayout={({ nativeEvent }) => collapse.onHeight(nativeEvent.layout.height)}
      // The browser does it on its own, so it never lags behind the page.
      style={[{ position: "sticky" as never, top: -collapse.end, zIndex: 2 }, style]}
    >
      {children}
    </View>
  );
}

/** Stays at the top of the screen while the night around it moves. */
export function PinnedView({
  style,
  children,
}: {
  collapse: Collapse;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  return (
    <View style={[{ position: "sticky" as never, top: 0, zIndex: 1 }, style]}>{children}</View>
  );
}

/** The keyboard can reach what has folded away: then the page goes back up to it. */
export const unfold = (event: { target: unknown }) => {
  const element = event.target as HTMLElement;
  if (!element.matches(":focus-visible")) return;
  for (let around = element.parentElement; around; around = around.parentElement) {
    if (around.scrollHeight > around.clientHeight && around.scrollTop > 0) {
      around.scrollTop = 0;
      return;
    }
  }
};
