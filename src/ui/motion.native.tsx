/** The same movements as motion.tsx, made by Reanimated instead of Motion. */
import {
  type ComponentRef,
  createContext,
  type ReactNode,
  type Ref,
  use,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  type HostInstance,
  type StyleProp,
  StyleSheet,
  View,
  type ViewProps,
  type ViewStyle,
} from "react-native";
import Animated, {
  cancelAnimation,
  cubicBezier,
  type DerivedValue,
  Easing,
  FadeOut,
  LayoutAnimationConfig,
  useAnimatedProps,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { G, Path, type PathProps } from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";
import { resolve } from "./css";
import { pathLength } from "./pathLength";
import { Ground } from "./primitives.native";
import { ScopeContext, themed, useValues } from "./scope.native";
import { BEAT, EASE, TIME } from "./timing";

export { BEAT, EASE, TIME };

const curve = Easing.bezier(...EASE);

/** Without a pointer nothing changes colour slowly: it is pressed or it is not. */
export const fade = {} as object;
export const glide = {
  transitionProperty: ["transform", "opacity"],
  transitionDuration: TIME.move * 1000,
  transitionTimingFunction: cubicBezier(...EASE),
} as object;

export const morph = {
  transitionProperty: ["width", "height", "left", "top", "borderRadius", "transform", "opacity"],
  transitionDuration: TIME.morph * 1000,
  transitionTimingFunction: cubicBezier(...EASE),
} as object;

/** Gives in a little under the finger. primitives.native.tsx has the sizes. */
export const press = (size: "button" | "icon" | "row" = "button") =>
  ({ dataSet: { press: size } }) as object;

/** Reanimated asks the device for less motion by itself. */
export function MotionProvider({ children }: { children: ReactNode }) {
  return children;
}

type Value = number | string | readonly number[];
/** What Motion can move here. */
type Look = { opacity?: Value; x?: Value; y?: Value; scale?: Value; width?: Value };
type Timing = { duration?: number; delay?: number; ease?: unknown; repeat?: number };
type Variants = Record<string, Look | { transition: { delayChildren: number } }>;

export type MotionViewProps = Omit<ViewProps, "style" | "children"> & {
  ref?: Ref<ComponentRef<typeof View>>;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  /** From alwaysLight and onNight. */
  dataSet?: { theme?: "light" | "night" };
  initial?: Look | string | false;
  animate?: Look | string;
  whileInView?: Look;
  viewport?: object;
  exit?: object;
  transition?: Timing;
  variants?: Variants;
};

const at = (value: Value | undefined, step: number) =>
  typeof value === "object" ? value[step] : value;

/** As React Native writes it. `step` is for what goes through several values. */
function styleOf({ opacity, x, y, scale, width }: Look, step = 0): ViewStyle {
  const transform = [
    ...(x === undefined ? [] : [{ translateX: at(x, step) }]),
    ...(y === undefined ? [] : [{ translateY: at(y, step) }]),
    ...(scale === undefined ? [] : [{ scale: at(scale, step) }]),
  ];
  return {
    ...(opacity === undefined ? {} : { opacity: at(opacity, step) }),
    ...(width === undefined ? {} : { width: at(width, step) }),
    ...(transform.length === 0 ? {} : { transform }),
  } as ViewStyle;
}

const stepsOf = (look: Look) =>
  Math.max(
    1,
    ...Object.values(look).map((value) => (typeof value === "object" ? value.length : 1)),
  );

/** From one look to another, or through the values of one. */
function keyframes(from: Look | null, to: Look): Record<string, ViewStyle> {
  const count = stepsOf(to);
  if (count === 1) return { from: styleOf(from ?? to), to: styleOf(to) };
  return Object.fromEntries(
    Array.from({ length: count }, (_, step) => [
      `${(step / (count - 1)) * 100}%`,
      styleOf(to, step),
    ]),
  );
}

/** Gives each row of a list its turn. */
const Turns = createContext<{ take: () => number; pace: number } | null>(null);

/** A View that comes in with a movement. */
export function MotionView({
  style,
  initial,
  animate,
  whileInView,
  viewport: _viewport,
  exit,
  transition,
  variants,
  dataSet,
  children,
  ...props
}: MotionViewProps) {
  const scope = use(ScopeContext);
  const theme = dataSet?.theme;
  const values = theme ? scope[theme] : scope.values;
  const still = useReducedMotion();
  const turns = use(Turns);
  const leads = typeof animate === "string";
  const follows = variants !== undefined && !leads && turns !== null;
  const [turn] = useState(() => (follows ? turns.take() : 0));
  const from = follows ? (variants.hidden as Look) : typeof initial === "object" ? initial : null;
  const to = follows
    ? (variants.shown as Look)
    : (whileInView ?? (typeof animate === "object" ? animate : null));
  const moves = to !== null && !still && initial !== false && (from !== null || stepsOf(to) > 1);
  const delay = follows ? turn * turns.pace : (transition?.delay ?? 0);
  const view = (
    <Animated.View
      {...props}
      exiting={exit ? FadeOut.duration(TIME.quick * 1000) : undefined}
      style={[
        themed(style, values),
        to && styleOf(to),
        moves &&
          ({
            animationName: keyframes(from, to),
            animationDuration: (transition?.duration ?? TIME.move) * 1000,
            animationDelay: delay * 1000,
            animationTimingFunction: cubicBezier(...EASE),
            animationIterationCount: transition?.repeat === Infinity ? "infinite" : 1,
            animationFillMode: "both",
          } as object),
      ]}
    >
      {children}
    </Animated.View>
  );
  const placed = theme ? <Ground name={theme}>{view}</Ground> : view;
  return leads ? <Leader variants={variants}>{placed}</Leader> : placed;
}

function Leader({ variants, children }: { variants?: Variants; children: ReactNode }) {
  const [turns] = useState(() => {
    let next = 0;
    const shown = variants?.shown as { transition?: { delayChildren?: number } } | undefined;
    return { take: () => next++, pace: shown?.transition?.delayChildren ?? 0 };
  });
  return <Turns value={turns}>{children}</Turns>;
}

/** Between one row and the next. */
export const stagger = (seconds: number) => seconds;

/** Comes up into its place when it appears. */
export function Rise({
  order = 0,
  from = 14,
  ...props
}: MotionViewProps & { order?: number; from?: number }) {
  return (
    <MotionView
      initial={{ opacity: 0, y: from }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: TIME.move, delay: order * BEAT }}
      {...props}
    />
  );
}

type Place = { x: number; y: number; width: number; height: number };
/** Where the mark of each group was, inside the group. */
const places = new Map<string, Place>();

function placeIn(mark: HostInstance): Place | null {
  const group = mark.parentElement?.parentElement;
  if (!group) return null;
  const { x, y, width, height } = mark.getBoundingClientRect();
  const around = group.getBoundingClientRect();
  return { x: x - around.x, y: y - around.y, width, height };
}

const STAYS: Place = { x: 0, y: 0, width: 0, height: 0 };

/**
 * The mark of the chosen option. Each choice draws another one, which starts where the last
 * one was and goes to its place.
 */
export function Thumb({ group, style }: { group: string; at: string; style: ViewStyle }) {
  const mark = useRef<HostInstance>(null);
  const still = useReducedMotion();
  const away = useSharedValue(STAYS);
  const left = useSharedValue(0);
  const inset = Number(style.inset ?? 0);
  useLayoutEffect(() => {
    const place = mark.current && placeIn(mark.current);
    if (!place) return;
    const before = places.get(group);
    places.set(group, place);
    if (!before || still) return;
    away.value = {
      x: before.x - place.x,
      y: before.y - place.y,
      width: before.width - place.width,
      height: before.height - place.height,
    };
    left.value = 1;
    left.value = withTiming(0, { duration: TIME.move * 1000, easing: curve });
  }, [group, still, away, left]);
  const moving = useAnimatedStyle(() => {
    const { x, y, width, height } = away.value;
    return {
      left: inset + x * left.value,
      right: inset - (x + width) * left.value,
      top: inset + y * left.value,
      bottom: inset - (y + height) * left.value,
    };
  });
  const { inset: _inset, ...look } = style;
  return <Animated.View ref={mark} aria-hidden style={[themed(look, useValues()), moving]} />;
}

/** Whether the rows were there from the start, when nothing has to open. */
const Settled = createContext<{ current: boolean }>({ current: false });

/** Around rows with a `key`: they open their room instead of jumping. */
export function Rows({ children }: { children: ReactNode }) {
  const settled = useRef(false);
  useEffect(() => {
    settled.current = true;
  }, []);
  return <Settled value={settled}>{children}</Settled>;
}

/**
 * One row in Rows. The space between rows goes inside, so that it opens too. A row that opens
 * keeps following the height of what is in it: no clock decides that it is open, because a slow
 * phone would still be halfway and leave it closed. It leaves at once: making the receipt empties
 * the paper and changes the page, and rows on their way out would float over the next one.
 */
export function OpeningRow({ children }: { children: ReactNode }) {
  const settled = use(Settled);
  const still = useReducedMotion();
  const [opens] = useState(() => settled.current && !still);
  const open = useSharedValue(0);
  const tall = useSharedValue(0);
  const room = useAnimatedStyle(() => ({ height: tall.value * open.value, opacity: open.value }));
  return (
    <Animated.View style={opens ? [styles.opening, room] : undefined}>
      <View
        style={opens ? styles.natural : undefined}
        onLayout={({ nativeEvent }) => {
          if (!opens) return;
          const first = tall.value === 0;
          tall.set(nativeEvent.layout.height);
          if (first) open.set(withTiming(1, { duration: TIME.move * 1000, easing: curve }));
        }}
      >
        {children}
      </View>
    </Animated.View>
  );
}

/** How long what is in AnimatePresence is still there when the next one starts. */
export const LEAVING = TIME.quick;

/** What leaves says so itself, with `exit`. With the page it leaves at once. */
export function AnimatePresence({ children }: { children: ReactNode; mode?: "wait" }) {
  return <LayoutAnimationConfig skipExiting>{children}</LayoutAnimationConfig>;
}
export const useIsPresent = () => true;

/** The window of a dialog fades by itself, and the rest leaves at once. */
export function useFarewell(_ref: unknown, _inside?: object): void {}

const MovingPath = Animated.createAnimatedComponent(Path);
const MovingGroup = Animated.createAnimatedComponent(G);

type Drawing = {
  initial?: { pathLength?: number; opacity?: number; strokeOpacity?: number };
  transition?: { duration?: number; delay?: number };
};

/** Goes from 0 to 1 when it appears. */
function useArrival(transition: Drawing["transition"]) {
  const still = useReducedMotion();
  const progress = useSharedValue(still ? 1 : 0);
  const { duration = TIME.move, delay = 0 } = transition ?? {};
  useEffect(() => {
    const timing = withTiming(1, { duration: duration * 1000, easing: curve });
    progress.value = withDelay(delay * 1000, timing);
  }, [progress, duration, delay]);
  return progress;
}

/** A line that is drawn from its start to its end, or a surface that fades in. */
function DrawnPath({
  initial,
  transition,
  style,
  ...props
}: Omit<PathProps, "style"> &
  Drawing & {
    animate?: object;
    whileInView?: object;
    viewport?: object;
    style?: { opacity?: number };
  }) {
  const values = useValues();
  const progress = useArrival(transition);
  const drawn = initial?.pathLength === 0;
  // A bit longer than it is, so nothing is missing at the end. Never zero: Android closes the
  // app with a dash that has no length.
  const length = drawn ? pathLength(props.d ?? "") * 1.01 + 1 : 0;
  const shown = style?.opacity ?? 1;
  const moving = useAnimatedProps((): object =>
    drawn
      ? {
          strokeDasharray: [length, length],
          strokeDashoffset: length * (1 - progress.value),
          // The round end of a stroke would show before the stroke does.
          strokeOpacity: progress.value > 0 ? shown : 0,
        }
      : { opacity: progress.value },
  );
  const { animate: _a, whileInView: _w, viewport: _v, ...rest } = props;
  const tint = (value: unknown) => (typeof value === "string" ? resolve(value, values) : value);
  return (
    <MovingPath
      {...rest}
      fill={tint(rest.fill) as string}
      stroke={tint(rest.stroke) as string}
      animatedProps={moving as object}
    />
  );
}

function FadingGroup({
  transition,
  children,
}: Drawing & { animate?: object; children: ReactNode }) {
  const progress = useArrival(transition);
  const moving = useAnimatedProps(() => ({ opacity: progress.value }));
  return <MovingGroup animatedProps={moving}>{children}</MovingGroup>;
}

export const motion = { path: DrawnPath, g: FadingGroup };

export const useStill = useReducedMotion;

/** Where something is, compared with its own place: pixels, times its size and radians. */
export type Pose = {
  opacity?: number;
  x?: number;
  y?: number;
  scaleX?: number;
  scaleY?: number;
  turn?: number;
  /** Of its lower left corner. */
  sweep?: number;
};
/** One movement of many parts. Each FrameView takes its own from the same frame. */
export type Frames<Frame> = DerivedValue<Frame>;

/** Runs a movement that is worked out for every moment, once, from when it is `running`. */
export function useFrames<Frame>(
  frameAt: (seconds: number) => Frame,
  { seconds, running, onEnd }: { seconds: number; running: boolean; onEnd: () => void },
): Frames<Frame> {
  const time = useSharedValue(0);
  const end = useEffectEvent(onEnd);
  useEffect(() => {
    if (!running) return;
    const over = () => end();
    time.set(
      withTiming(seconds, { duration: seconds * 1000, easing: Easing.linear }, (finished) => {
        if (finished) scheduleOnRN(over);
      }),
    );
    return () => cancelAnimation(time);
  }, [time, running, seconds]);
  return useDerivedValue(() => frameAt(time.get()), [frameAt]);
}

/** A View that a movement places, frame by frame, without drawing the page again. */
export function FrameView<Frame>({
  frames,
  pose,
  style,
  ...props
}: Omit<ViewProps, "style"> & {
  style?: StyleProp<ViewStyle>;
  frames: Frames<Frame>;
  pose: (frame: Frame) => Pose;
}) {
  const placed = useAnimatedStyle(() => {
    const { opacity, x = 0, y = 0, scaleX = 1, scaleY = 1, turn = 0, sweep } = pose(frames.get());
    return {
      ...(sweep === undefined ? {} : { borderBottomLeftRadius: sweep }),
      opacity: opacity ?? 1,
      transform: [
        { translateX: x },
        { translateY: y },
        { rotate: `${turn}rad` },
        { scaleX },
        { scaleY },
      ],
    };
  }, [frames, pose]);
  return <Animated.View {...props} style={[themed(style, useValues()), placed]} />;
}

const styles = StyleSheet.create({
  opening: { overflow: "hidden" },
  natural: { position: "absolute", left: 0, right: 0, top: 0 },
});
