import type { ReactNode } from "react";
import { StyleSheet, View } from "@/ui/primitives";
import Svg, { Path } from "@/ui/svg";
import { type Frames, FrameView, type Pose } from "@/ui/motion";
import { Text } from "@/ui/Text";
import { font, radius } from "@/ui/theme";
import type { Frame } from "./printRun";

/** As wide as a receipt looks natural on a screen. */
export const PAPER_WIDTH = 400;
/** How much of the printer is on each side of the paper. */
const SIDE = 20;
const HEIGHT = 46;
/** The paper starts this far behind the lower edge of the printer. */
const HIDDEN = 5;

/** What the printer is made of. It is the same thing in the light and in the dark. */
const MATERIAL = {
  body: "linear-gradient(180deg, #3b5068 0%, #263a51 10%, #172739 55%, #0c1725 100%)",
  top: "linear-gradient(180deg, #54708f 0%, #2f455e 100%)",
  sheen:
    "linear-gradient(90deg, rgba(255, 255, 255, 0) 0%, rgba(255, 255, 255, 0.1) 30%, rgba(255, 255, 255, 0.02) 55%, rgba(255, 255, 255, 0) 100%)",
  steel: "linear-gradient(180deg, #6e7d8f 0%, #e6ebf1 35%, #a8b4c2 60%, #687789 100%)",
  glint:
    "linear-gradient(90deg, rgba(255, 255, 255, 0) 0%, #ffffff 50%, rgba(255, 255, 255, 0) 100%)",
  button: "linear-gradient(180deg, #ffdc7d 0%, #ffc93c 25%, #e0a51a 100%)",
  shade: "linear-gradient(180deg, rgba(11, 27, 47, 0.4) 0%, rgba(11, 27, 47, 0) 100%)",
  bend: "linear-gradient(180deg, rgba(11, 27, 47, 0) 0%, rgba(11, 27, 47, 0.09) 45%, rgba(11, 27, 47, 0) 100%)",
  teeth: "#8c99a8",
  hole: "#050a12",
  name: "#93a8bf",
  amber: "#ffd257",
  green: "#6ff5b5",
};
const painted = (image: string) => ({ backgroundImage: image }) as object;

const edge = (teeth: number) =>
  `M0 0H${teeth * 2}V1${Array.from(
    { length: teeth },
    (_, tooth) => `L${teeth * 2 - tooth * 2 - 1} 3L${teeth * 2 - tooth * 2 - 2} 1`,
  ).join("")}Z`;

/** A row of teeth, as wide as what is around it. */
export function Teeth({ count, height, fill }: { count: number; height: number; fill: string }) {
  return (
    <Svg
      width="100%"
      height={height}
      viewBox={`0 0 ${count * 2} 3`}
      preserveAspectRatio="none"
      aria-hidden
    >
      <Path d={edge(count)} fill={fill} />
    </Svg>
  );
}

const shaken = ({ shake }: Frame): Pose => {
  "worklet";
  return { y: shake };
};
const cutting = ({ blade }: Frame): Pose => {
  "worklet";
  return { y: blade };
};
const shining = ({ glint }: Frame): Pose => {
  "worklet";
  return { x: glint * 260, opacity: glint > 0 && glint < 1 ? 0.9 : 0 };
};
const busy = (frame: Frame): Pose => {
  "worklet";
  return { opacity: frame.busy };
};
const done = (frame: Frame): Pose => {
  "worklet";
  return { opacity: frame.done };
};

/** Moves with the printer while it prints, and is there the rest of the time. */
function Part({
  frames,
  pose,
  style,
  children,
}: {
  frames: Frames<Frame> | undefined;
  pose: (frame: Frame) => Pose;
  style: object;
  children?: ReactNode;
}) {
  if (!frames) return <View style={style}>{children}</View>;
  return (
    <FrameView frames={frames} pose={pose} style={style}>
      {children}
    </FrameView>
  );
}

/** The printer of the counter. What is in it comes out of its mouth. */
export function Printer({ frames, children }: { frames?: Frames<Frame>; children: ReactNode }) {
  return (
    <View style={styles.printer}>
      <Part frames={frames} pose={shaken} style={styles.housing}>
        <View aria-hidden style={styles.body}>
          <View style={[styles.top, painted(MATERIAL.top)]}>
            <Text style={styles.name}>shoco</Text>
          </View>
          <View style={styles.front}>
            <View style={[styles.button, painted(MATERIAL.button)]} />
            <View style={styles.vents}>
              {Array.from({ length: 9 }, (_, index) => (
                <View key={index} style={styles.vent} />
              ))}
            </View>
            <View style={styles.light}>
              {frames ? (
                <Part frames={frames} pose={busy} style={[styles.lamp, styles.amber]} />
              ) : null}
              <Part frames={frames} pose={done} style={[styles.lamp, styles.green]} />
            </View>
          </View>
          <View style={[styles.sheen, painted(MATERIAL.sheen)]} />
          <View style={styles.slot}>
            <Part frames={frames} pose={cutting} style={styles.blade}>
              <View style={[styles.steel, painted(MATERIAL.steel)]}>
                {frames ? (
                  <Part
                    frames={frames}
                    pose={shining}
                    style={[styles.glint, painted(MATERIAL.glint)]}
                  />
                ) : null}
              </View>
              <Teeth count={51} height={3} fill={MATERIAL.teeth} />
            </Part>
          </View>
        </View>
      </Part>
      <View style={styles.exit}>{children}</View>
    </View>
  );
}

const shading = ({ shade }: Frame): Pose => {
  "worklet";
  return { opacity: shade };
};
const bending = ({ bend }: Frame): Pose => {
  "worklet";
  return { opacity: bend };
};

/** What the lip of the printer, and the bend of the paper below it, take from the light. */
export function MouthShade({ frames }: { frames?: Frames<Frame> }) {
  return (
    <>
      <Part frames={frames} pose={shading} style={[styles.shade, painted(MATERIAL.shade)]} />
      {frames ? (
        <Part frames={frames} pose={bending} style={[styles.bend, painted(MATERIAL.bend)]} />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  printer: { width: "100%", maxWidth: PAPER_WIDTH + 2 * SIDE, alignSelf: "center" },
  /** Over the paper, which comes out from below it. */
  housing: { zIndex: 1 },
  body: {
    height: HEIGHT,
    borderRadius: 7,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    boxShadow: "0 3px 9px rgba(11, 27, 47, 0.22)",
    ...painted(MATERIAL.body),
  },
  top: {
    height: 17,
    alignItems: "center",
    justifyContent: "center",
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderBottomWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.45)",
  },
  name: {
    fontFamily: font.bold,
    fontSize: 10.5,
    lineHeight: 14,
    letterSpacing: 0.4,
    color: MATERIAL.name,
  },
  front: {
    height: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
  },
  button: {
    width: 24,
    height: 9,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: MATERIAL.hole,
  },
  vents: { flexDirection: "row", gap: 4.5 },
  vent: { width: 6, height: 2, borderRadius: 1, backgroundColor: "rgba(0, 0, 0, 0.55)" },
  light: { width: 24, height: 6, alignItems: "center" },
  lamp: { position: "absolute", width: 5, height: 5, borderRadius: radius.pill },
  amber: { backgroundColor: MATERIAL.amber, boxShadow: "0 0 7px 2px rgba(255, 201, 60, 0.6)" },
  green: { backgroundColor: MATERIAL.green, boxShadow: "0 0 7px 2px rgba(88, 240, 168, 0.5)" },
  sheen: { position: "absolute", inset: 0, borderTopLeftRadius: radius.lg },
  slot: { height: 6, marginHorizontal: 12, marginTop: 1, backgroundColor: MATERIAL.hole },
  blade: { marginHorizontal: 2, marginTop: 1 },
  steel: { height: 5, overflow: "hidden" },
  glint: { width: 50, height: 5 },
  /** Starts behind the lower edge, so the paper is hidden until it is out. */
  exit: {
    marginTop: -HIDDEN,
    paddingHorizontal: SIDE,
    paddingBottom: 28,
    overflow: "hidden",
  },
  shade: {
    position: "absolute",
    top: 0,
    left: SIDE,
    right: SIDE,
    height: 26,
    pointerEvents: "none",
  },
  bend: {
    position: "absolute",
    top: 0,
    left: SIDE,
    right: SIDE,
    height: 130,
    pointerEvents: "none",
  },
});
