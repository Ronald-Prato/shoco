import { useCallback, useEffect, useMemo, useState } from "react";
import type { Layout } from "@shared/invoice/layout";
import { LayoutPage } from "@/features/invoices/InvoicePreview";
import { StyleSheet, View } from "@/ui/primitives";
import { type Frames, FrameView, type Pose, useFrames } from "@/ui/motion";
import { alwaysLight, color } from "@/ui/theme";
import { TornEdge } from "./Paper";
import { MouthShade, Printer } from "./Printer";
import { playPrinter } from "./printerSound";
import {
  type Frame,
  frameAt,
  planRun,
  type PrintRun,
  STRIPS,
  TIP_HEIGHT,
  TORN_HEIGHT,
} from "./printRun";

/** The paper does not wait longer than this for its sound, in milliseconds. */
const PATIENCE = 600;

/** The sheet of a receipt while the printer makes it. `onDone` when it hangs still. */
export function PrintedPaper({
  layout,
  sound,
  onDone,
}: {
  layout: Layout;
  sound: boolean;
  onDone: () => void;
}) {
  const [width, setWidth] = useState(0);
  const run = useMemo(() => planRun(layout), [layout]);
  const started = useStart(run, sound && width > 0);
  const height = (width * layout.height) / layout.width + TORN_HEIGHT;
  const frames = useFrames(
    useCallback(
      (time: number) => {
        "worklet";
        return frameAt(run, height, time);
      },
      [run, height],
    ),
    { seconds: run.seconds, running: width > 0 && (started || !sound), onEnd: onDone },
  );
  return (
    <Printer frames={frames}>
      <View
        {...alwaysLight}
        aria-hidden
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        style={{ height: height || undefined }}
      >
        {width > 0 ? <Tape layout={layout} height={height} frames={frames} /> : null}
      </View>
      <MouthShade frames={frames} />
    </Printer>
  );
}

/** The piece behind the end of the paper that casts its shadow, and how far it falls. */
const LIFTED = 44;
const FALL = 80;

/** Whether the sound has started, or was given up. */
function useStart(run: PrintRun, wanted: boolean): boolean {
  const [started, setStarted] = useState(false);
  useEffect(() => {
    if (!wanted) return;
    let gone = false;
    let stop = () => {};
    let late = false;
    const start = () => setStarted(true);
    const patience = setTimeout(() => {
      late = true;
      start();
    }, PATIENCE);
    playPrinter(run)
      .then((silence) => {
        // A sound that no longer goes with the paper is worse than none.
        if (gone || late) return silence();
        stop = silence;
        start();
      })
      .catch((error: unknown) => {
        console.warn("The printer has no sound", error);
        if (!gone) start();
      })
      .finally(() => clearTimeout(patience));
    return () => {
      gone = true;
      clearTimeout(patience);
      stop();
    };
  }, [run, wanted]);
  return started;
}

const swinging = ({ drop, turn }: Frame): Pose => {
  "worklet";
  return { y: drop, turn };
};
const sliding = ({ body }: Frame): Pose => {
  "worklet";
  return { y: body };
};
/** The end looks shorter while it is curled, and the shadow of the paper with it. */
const shadowed =
  (height: number) =>
  (frame: Frame): Pose => {
    "worklet";
    return { y: frame.end - height };
  };
/** The higher the end is, the further its own shadow falls from it. */
const lifted = ({ lift, end }: Frame): Pose => {
  "worklet";
  return { y: end - LIFTED - FALL + lift * 0.5, opacity: Math.min(1, lift / 26) };
};

function Tape({
  layout,
  height,
  frames,
}: {
  layout: Layout;
  height: number;
  frames: Frames<Frame>;
}) {
  const page = layout.pages[0]!;
  const flat = height - TIP_HEIGHT;
  const strip = (TIP_HEIGHT - TORN_HEIGHT) / STRIPS;
  const shadow = useMemo(() => shadowed(height), [height]);
  /** Points of the layout in a pixel. */
  const unit = layout.height / (height - TORN_HEIGHT);
  return (
    <FrameView frames={frames} pose={swinging} style={styles.tape}>
      <FrameView frames={frames} pose={lifted} style={styles.liftShadow} />
      <FrameView
        frames={frames}
        pose={shadow}
        style={[styles.shadow, { height: height - TORN_HEIGHT }]}
      />
      <FrameView frames={frames} pose={sliding} style={[styles.piece, { height: flat + 1 }]}>
        <LayoutPage layout={layout} page={page} slice={{ from: 0, to: (flat + 1) * unit }} hidden />
      </FrameView>
      {Array.from({ length: STRIPS }, (_, index) => (
        <Strip key={index} frames={frames} index={index} height={strip}>
          <View style={[styles.piece, { height: strip + 1 }]}>
            <LayoutPage
              layout={layout}
              page={page}
              slice={{
                from: (flat + index * strip) * unit,
                to: (flat + (index + 1) * strip + 1) * unit,
              }}
              hidden
            />
          </View>
        </Strip>
      ))}
      <Strip frames={frames} index={STRIPS} height={TORN_HEIGHT}>
        <TornEdge />
      </Strip>
    </FrameView>
  );
}

/** A strip across the paper. It goes from its upper edge, and it grows from its middle. */
function Strip({
  frames,
  index,
  height,
  children,
}: {
  frames: Frames<Frame>;
  index: number;
  height: number;
  children: React.ReactNode;
}) {
  const pose = useCallback(
    ({ strips }: Frame): Pose => {
      "worklet";
      const { y, scaleX, scaleY } = strips[index]!;
      return { y: y + (height * (scaleY - 1)) / 2, scaleX, scaleY };
    },
    [index, height],
  );
  return (
    <FrameView frames={frames} pose={pose} style={[styles.strip, { height }]}>
      {children}
    </FrameView>
  );
}

const styles = StyleSheet.create({
  tape: { position: "absolute", inset: 0, transformOrigin: "50% 0%" },
  piece: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    overflow: "hidden",
    backgroundColor: color.surface,
  },
  strip: { position: "absolute", top: 0, left: 0, right: 0 },
  shadow: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    boxShadow: "0 6px 24px rgba(11, 27, 47, 0.14)",
  },
  liftShadow: {
    position: "absolute",
    top: 0,
    left: 14,
    right: 14,
    height: LIFTED,
    // It is hidden behind the paper, far enough from its shadow to leave no hole in it.
    boxShadow: `0 ${FALL}px 20px 2px rgba(11, 27, 47, 0.2)`,
  },
});
