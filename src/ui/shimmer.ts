import { StyleSheet } from "./primitives";
import { color, radius } from "./theme";

/** For something that is about to change: a band of light crosses it, again and again. */
export const shimmer = StyleSheet.create({
  on: {
    borderRadius: radius.sm,
    backgroundColor: color.sunken,
    // The band is out of sight at both ends, so it has no jump.
    backgroundImage: `linear-gradient(100deg, transparent 42%, ${color.thumb} 50%, transparent 58%)`,
    backgroundSize: "250% 100%",
    animationKeyframes: {
      from: { backgroundPosition: "100% 0" },
      to: { backgroundPosition: "0% 0" },
    },
    animationDuration: "1300ms",
    animationTimingFunction: "linear",
    animationIterationCount: "infinite",
  } as object,
}).on;
