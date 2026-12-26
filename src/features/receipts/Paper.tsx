import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { alwaysLight, color, radius } from "@/ui/theme";
import { Aura, type Glow, Shimmer } from "./Neon";

/** As wide as a receipt looks natural on a screen. */
export const PAPER_WIDTH = 400;

const TEETH = 34;
const TORN_EDGE = `M0 0H${TEETH * 2}V1${Array.from(
  { length: TEETH },
  (_, tooth) => `L${TEETH * 2 - tooth * 2 - 1} 3L${TEETH * 2 - tooth * 2 - 2} 1`,
).join("")}Z`;
const EDGE_HEIGHT = 8;
/** The same outline for the whole paper, whatever its size. */
const PAPER_SHAPE = `polygon(0 0, 100% 0, ${Array.from({ length: TEETH * 2 + 1 }, (_, point) => {
  const x = `${(100 - (point * 50) / TEETH).toFixed(3)}%`;
  return point % 2 === 1
    ? `${x} 100%`
    : `${x} calc(100% - ${((EDGE_HEIGHT * 2) / 3).toFixed(2)}px)`;
}).join(", ")})`;

/** A strip of paper that comes out of the slot of a printer and ends in a torn edge. */
export function Paper({
  children,
  printing = false,
  neon,
}: {
  children: ReactNode;
  /** Slides out of the slot when it appears. */
  printing?: boolean;
  /** The light of a voice note, for a paper that is filled in with one. */
  neon?: { glow: Glow; level: () => number };
}) {
  return (
    <View style={styles.printer}>
      {neon ? <Aura glow={neon.glow} level={neon.level} shape={PAPER_SHAPE} /> : null}
      <View style={styles.slot} aria-hidden>
        <View style={styles.mouth} />
      </View>
      <View style={styles.exit}>
        <View {...alwaysLight} style={[styles.paper, printing && (styles.printing as object)]}>
          <View style={styles.sheet}>{children}</View>
          <Svg
            width="100%"
            height={EDGE_HEIGHT}
            viewBox={`0 0 ${TEETH * 2} 3`}
            preserveAspectRatio="none"
            aria-hidden
          >
            <Path d={TORN_EDGE} fill={color.surface} />
          </Svg>
          {neon ? <Shimmer glow={neon.glow} shape={PAPER_SHAPE} /> : null}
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
  /** Starts at the mouth, so the paper is hidden until it is out. global.css lights it from behind. */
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
