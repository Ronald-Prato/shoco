import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { alwaysLight, color, radius } from "@/ui/theme";

/** As wide as a receipt looks natural on a screen. */
export const PAPER_WIDTH = 400;

const TEETH = 34;
const TORN_EDGE = `M0 0H${TEETH * 2}V1${Array.from(
  { length: TEETH },
  (_, tooth) => `L${TEETH * 2 - tooth * 2 - 1} 3L${TEETH * 2 - tooth * 2 - 2} 1`,
).join("")}Z`;

/** A strip of paper that comes out of the slot of a printer and ends in a torn edge. */
export function Paper({
  children,
  printing = false,
}: {
  children: ReactNode;
  /** Slides out of the slot when it appears. */
  printing?: boolean;
}) {
  return (
    <View style={styles.printer}>
      <View style={styles.slot} aria-hidden>
        <View style={styles.mouth} />
      </View>
      <View style={styles.exit}>
        <View {...alwaysLight} style={[styles.paper, printing && (styles.printing as object)]}>
          <View style={styles.sheet}>{children}</View>
          <Svg
            width="100%"
            height={8}
            viewBox={`0 0 ${TEETH * 2} 3`}
            preserveAspectRatio="none"
            aria-hidden
          >
            <Path d={TORN_EDGE} fill={color.surface} />
          </Svg>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  printer: { width: "100%", maxWidth: PAPER_WIDTH + 40, alignSelf: "center" },
  slot: {
    height: 26,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: color.panel,
  },
  mouth: { height: 6, borderRadius: radius.pill, backgroundColor: "#000000" },
  /** Starts at the mouth, so the paper is hidden until it is out. */
  exit: { marginTop: -13, paddingHorizontal: 20, paddingBottom: 24, overflow: "hidden" },
  paper: { filter: "drop-shadow(0 6px 14px rgba(19, 33, 30, 0.14))" as never },
  sheet: {
    backgroundColor: color.surface,
    // The shade that the printer casts on the paper.
    backgroundImage: "linear-gradient(rgba(19, 33, 30, 0.22), rgba(19, 33, 30, 0) 18px)" as never,
  },
  printing: {
    animationKeyframes: {
      from: { transform: "translateY(-100%)" },
      to: { transform: "translateY(0)" },
    },
    animationDuration: "900ms",
    animationTimingFunction: "steps(14, end)",
  } as object,
});
