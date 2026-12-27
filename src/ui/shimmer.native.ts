import { PALETTES } from "./palette";
import { radius } from "./theme";

/**
 * For something that is about to change: it lights up again and again. It is always on the
 * paper or next to it, and a colour that works on both.
 */
export const shimmer = {
  borderRadius: radius.sm,
  animationName: {
    "0%": { backgroundColor: PALETTES.light["sea-soft"] },
    "50%": { backgroundColor: PALETTES.light["sun-soft"] },
    "100%": { backgroundColor: PALETTES.light["sea-soft"] },
  },
  animationDuration: 1300,
  animationTimingFunction: "ease-in-out",
  animationIterationCount: "infinite",
} as object;
