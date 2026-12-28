/** The same as collapse.tsx, worked out on the thread that draws. */
import { type ReactNode } from "react";
import type { ScrollViewInstance } from "react-native";
import {
  useAnimatedRef,
  useDerivedValue,
  useScrollOffset,
  useSharedValue,
} from "react-native-reanimated";
import { type Frames, FrameView, type Pose } from "./motion.native";
import { type StyleProp, View, type ViewStyle } from "./primitives";
import { onNight } from "./theme";

/** How far the page is scrolled, and how far it scrolls until only the bar is left. */
export type Fold = { y: number; end: number };

export type Collapse = ReturnType<typeof useCollapse>["collapse"];

/** `bar` is what stays in sight, in pixels. */
export function useCollapse(bar: number) {
  const scroller = useAnimatedRef<ScrollViewInstance>();
  const offset = useScrollOffset(scroller);
  const end = useSharedValue(0);
  const frames: Frames<Fold> = useDerivedValue(() => ({
    y: Math.max(0, offset.value),
    end: end.value,
  }));
  const collapse = {
    frames,
    end: 0,
    onScroll: (_y: number) => {},
    /** How tall the night is before it folds. */
    onHeight: (height: number) => end.set(Math.max(0, height - bar)),
  };
  /** The scroller is for the ScrollView of the page. */
  return { scroller, collapse };
}

const holding = ({ y, end }: Fold): Pose => {
  "worklet";
  return { y: Math.max(0, y - end) };
};
const pinned = ({ y, end }: Fold): Pose => {
  "worklet";
  return { y: Math.min(y, end) };
};

type FoldingProps = { collapse: Collapse; style?: StyleProp<ViewStyle>; children: ReactNode };

/** The night. It scrolls with the page until only its last part is left, and stays there. */
export function FoldingView({ collapse, style, children }: FoldingProps) {
  return (
    <FrameView frames={collapse.frames} pose={holding} style={{ zIndex: 2 }}>
      <View
        {...onNight}
        onLayout={({ nativeEvent }) => collapse.onHeight(nativeEvent.layout.height)}
        style={style}
      >
        {children}
      </View>
    </FrameView>
  );
}

/** Stays at the top of the screen while the night around it moves. */
export function PinnedView({ collapse, style, children }: FoldingProps) {
  return (
    <FrameView frames={collapse.frames} pose={pinned} style={[{ zIndex: 1 }, style]}>
      {children}
    </FrameView>
  );
}

export const unfold = (_event: { target: unknown }) => {};
