import { useRef, useState } from "react";
import type { AccessibilityActionEvent, GestureResponderEvent, HostInstance } from "react-native";
import type { ScrubOptions } from "./useScrub.types";

/** What it moved before it is clear that the finger reads the chart and does not scroll. */
const SURE = 6;

/** Reads a chart with a finger. For screen readers it is a slider, as on the web. */
export function useScrub({ label, count, rest, indexAt, describe }: ScrubOptions) {
  const [chosen, setChosen] = useState<number | null>(null);
  /** Where the finger came down, and the chart under it. */
  const start = useRef({ x: 0, y: 0 });
  // The chart may have fewer marks than before.
  const active = chosen !== null && chosen < count ? chosen : null;
  const shown = active ?? rest;
  const point = ({ nativeEvent, currentTarget }: GestureResponderEvent) => {
    const { pageX, pageY } = nativeEvent;
    (currentTarget as unknown as HostInstance).measureInWindow((left, top, width, height) => {
      const index = indexAt((pageX - left) / width, (pageY - top) / height);
      if (index !== null) setChosen(index);
    });
  };
  const props = {
    accessible: true,
    role: "slider",
    "aria-label": label,
    "aria-valuemin": 0,
    "aria-valuemax": count - 1,
    "aria-valuenow": shown,
    "aria-valuetext": describe(shown),
    accessibilityActions: [{ name: "increment" }, { name: "decrement" }],
    onAccessibilityAction: ({ nativeEvent }: AccessibilityActionEvent) => {
      const next = shown + (nativeEvent.actionName === "increment" ? 1 : -1);
      if (next >= 0 && next < count) setChosen(next);
    },
    onStartShouldSetResponder: () => true,
    onResponderGrant: (event: GestureResponderEvent) => {
      start.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
      point(event);
    },
    onResponderMove: point,
    // The page takes the finger when it goes up or down, and not once it reads along the chart.
    onResponderTerminationRequest: ({ nativeEvent }: GestureResponderEvent) => {
      const across = Math.abs(nativeEvent.pageX - start.current.x);
      return across < SURE || across < Math.abs(nativeEvent.pageY - start.current.y);
    },
  };
  return { active, shown, props: props as object };
}
