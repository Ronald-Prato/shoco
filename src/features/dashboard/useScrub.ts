import { useState } from "react";

type ScrubOptions = {
  label: string;
  count: number;
  /** What is read while nothing is chosen. */
  rest: number;
  /** The mark under a place of the chart, both from 0 to 1. Null if there is none. */
  indexAt: (x: number, y: number) => number | null;
  describe: (index: number) => string;
  /** How far the up and down arrows go, in a chart with rows. */
  row?: number;
};

/**
 * Reads a chart with the pointer, a finger or the arrow keys. For assistive technology it is
 * a slider that says the value of each mark, so nothing is only for those who see it.
 */
export function useScrub({ label, count, rest, indexAt, describe, row = 1 }: ScrubOptions) {
  const [chosen, setChosen] = useState<number | null>(null);
  // The chart may have fewer marks than before.
  const active = chosen !== null && chosen < count ? chosen : null;
  const shown = active ?? rest;
  const point = (event: PointerEvent & { currentTarget: HTMLElement }) => {
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    const index = indexAt((event.clientX - left) / width, (event.clientY - top) / height);
    if (index !== null) setChosen(index);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const steps: Partial<Record<string, number>> = {
      ArrowLeft: shown - 1,
      ArrowRight: shown + 1,
      ArrowUp: shown - row,
      ArrowDown: shown + row,
      Home: 0,
      End: count - 1,
    };
    const next = steps[event.key];
    if (next === undefined) return;
    event.preventDefault();
    if (next >= 0 && next < count) setChosen(next);
  };
  const props = {
    role: "slider",
    tabIndex: 0,
    "aria-label": label,
    "aria-valuemin": 0,
    "aria-valuemax": count - 1,
    "aria-valuenow": shown,
    "aria-valuetext": describe(shown),
    onPointerDown: point,
    onPointerMove: point,
    // A finger leaves when it is lifted, and then there is still something to read.
    onPointerLeave: (event: PointerEvent) => {
      if (event.pointerType === "mouse") setChosen(null);
    },
    onBlur: () => setChosen(null),
    onKeyDown,
  };
  return { active, shown, props: props as object };
}
