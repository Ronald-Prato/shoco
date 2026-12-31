import {
  animate,
  AnimatePresence,
  motion,
  MotionConfig,
  type MotionProps,
  type TargetAndTransition,
} from "motion/react-sync";
import {
  type ComponentRef,
  type ComponentType,
  type ReactNode,
  type Ref,
  type RefObject,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { type StyleProp, StyleSheet, View, type ViewProps, type ViewStyle } from "./primitives";
import { BEAT, EASE, TIME } from "./timing";

export { AnimatePresence, motion, stagger, useIsPresent } from "motion/react-sync";

export { BEAT, EASE, TIME };

const CURVE = `cubic-bezier(${EASE.join(", ")})`;

/** For a style that changes: `fade` for colours, and `glide` for what also moves. */
const transition = (properties: string, seconds: number) =>
  ({
    transitionProperty: properties,
    transitionDuration: `${seconds * 1000}ms`,
    transitionTimingFunction: CURVE,
  }) as object;
export const fade = transition(
  "color, background-color, border-color, box-shadow, opacity",
  TIME.quick,
);
export const glide = transition("transform, opacity", TIME.move);
/** For what takes another size or place on the page. */
export const morph = transition(
  "width, height, left, top, border-radius, transform, opacity",
  TIME.morph,
);

/** Gives in a little under the finger. For any Pressable; global.css has the sizes. */
export const press = (size: "button" | "icon" | "row" = "button") =>
  ({ dataSet: { press: size } }) as object;

const REDUCED = "(prefers-reduced-motion: reduce)";
const prefersStill = () => window.matchMedia(REDUCED).matches;
function watchStill(onChange: () => void) {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** Around the app. For people who ask their device for less motion, everything is just there. */
export function MotionProvider({ children }: { children: ReactNode }) {
  const still = useStill();
  return (
    <MotionConfig transition={{ duration: TIME.move, ease: EASE }} skipAnimations={still}>
      {children}
    </MotionConfig>
  );
}

export type MotionViewProps = Omit<ViewProps, "style" | "children" | keyof MotionProps> &
  Omit<MotionProps, "style" | "children"> & {
    ref?: Ref<ComponentRef<typeof View>>;
    style?: StyleProp<ViewStyle>;
    children?: ReactNode;
  };

const Moving = motion.create(View) as unknown as ComponentType<MotionViewProps>;

/** A View that Motion can move. */
export function MotionView({ style, ...props }: MotionViewProps) {
  // Motion reads the style as one object.
  return <Moving {...props} style={StyleSheet.flatten(style)} />;
}

/** Comes up into its place when it appears. */
export function Rise({
  order = 0,
  from = 14,
  ...props
}: MotionViewProps & {
  /** Its turn among the things that come in together. */
  order?: number;
  /** How far below its place it starts, in pixels. */
  from?: number;
}) {
  return (
    <MotionView
      initial={{ opacity: 0, y: from }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: TIME.move, ease: EASE, delay: order * BEAT }}
      {...props}
    />
  );
}

/**
 * The mark of the chosen option. Each group has one, inside the option that is chosen, and it
 * slides to the next one. `group` comes from useId, and `at` is the option.
 */
export function Thumb({ group, at, style }: { group: string; at: string; style: ViewStyle }) {
  return (
    <MotionView
      aria-hidden
      layoutId={group}
      // Only a new choice moves it. When the page around it does, it goes along.
      layoutDependency={at}
      style={style}
    />
  );
}

/** AnimatePresence waits until the last one is gone, and on a phone the next one has to. */
export const LEAVING = 0;

/** Around rows with a `key`: they open and close their room instead of jumping. */
export function Rows({ children }: { children: ReactNode }) {
  return <AnimatePresence initial={false}>{children}</AnimatePresence>;
}

const CLOSED = { height: 0, opacity: 0, overflow: "hidden" };

/** One row in Rows. The space between rows goes inside, so that it closes too. */
export function OpeningRow({ children }: { children: ReactNode }) {
  const row = useRef<ComponentRef<typeof View>>(null);
  return (
    <MotionView
      ref={row}
      initial={CLOSED}
      animate={{ height: "auto", opacity: 1, transitionEnd: { overflow: "visible" } }}
      exit={CLOSED}
      onAnimationComplete={() => {
        // It took the focus when it had no height yet, so the browser did not make room for it.
        const element = row.current as unknown as HTMLElement | null;
        const focused = document.activeElement;
        if (element?.contains(focused)) focused?.scrollIntoView({ block: "nearest" });
      }}
    >
      {children}
    </MotionView>
  );
}

/**
 * Lets something go softly. React takes it away at once, so the focus and screen readers are
 * already where they belong, and a copy that nobody can touch fades in its place.
 */
export function useFarewell(
  ref: RefObject<unknown>,
  /** What its first child does meanwhile. */
  inside?: TargetAndTransition,
) {
  const move = useRef(inside);
  useLayoutEffect(() => {
    const element = ref.current as HTMLElement | null;
    const target = move.current;
    if (!element) return;
    return () => {
      if (!element.isConnected || prefersStill()) return;
      const { top, left, width, height } = element.getBoundingClientRect();
      if (width === 0) return;
      const copy = copyOf(element);
      Object.assign(copy.style, {
        position: "fixed",
        inset: "auto",
        top: `${top}px`,
        left: `${left}px`,
        width: `${width}px`,
        height: `${height}px`,
        maxWidth: "none",
        margin: "0",
        transform: "none",
        zIndex: "9999",
        pointerEvents: "none",
      });
      document.body.append(copy);
      const timing = { duration: TIME.quick, ease: EASE };
      if (target && copy.firstElementChild) animate(copy.firstElementChild, target, timing);
      void animate(copy, { opacity: 0 }, timing).then(() => copy.remove());
    };
  }, [ref]);
}

/** It looks the same, but there is nothing in it to find, read or focus. */
function copyOf(element: HTMLElement): HTMLElement {
  const copy = element.cloneNode(true) as HTMLElement;
  const originals = [element, ...element.querySelectorAll<HTMLElement>("*")];
  const copies = [copy, ...copy.querySelectorAll<HTMLElement>("*")];
  // Before they are on the page, where scrolling would have no effect.
  const scrolled: (() => void)[] = [];
  originals.forEach((original, index) => {
    const twin = copies[index]!;
    for (const name of ["id", "role", "aria-label", "aria-invalid", "aria-live", "aria-modal"]) {
      twin.removeAttribute(name);
    }
    if (original instanceof HTMLInputElement || original instanceof HTMLTextAreaElement) {
      (twin as HTMLInputElement).value = original.value;
    }
    const { scrollTop } = original;
    if (scrollTop > 0) scrolled.push(() => (twin.scrollTop = scrollTop));
  });
  copy.inert = true;
  copy.setAttribute("aria-hidden", "true");
  requestAnimationFrame(() => scrolled.forEach((scroll) => scroll()));
  return copy;
}

/** Whether this person asked their device for less motion. */
export const useStill = () => useSyncExternalStore(watchStill, prefersStill);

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
export type Frames<Frame> = {
  now: () => Frame;
  watch: (show: (frame: Frame) => void) => () => void;
};

/**
 * Runs a movement that is worked out for every moment, once, from when it is `running`.
 * `frameAt` and `pose` are worklets: on a phone they run on the thread that draws.
 */
export function useFrames<Frame>(
  frameAt: (seconds: number) => Frame,
  { seconds, running, onEnd }: { seconds: number; running: boolean; onEnd: () => void },
): Frames<Frame> {
  const [movement] = useState(() => {
    const shows = new Set<(frame: Frame) => void>();
    let frame = frameAt(0);
    return {
      frames: {
        now: () => frame,
        watch: (show: (frame: Frame) => void) => {
          shows.add(show);
          return () => void shows.delete(show);
        },
      },
      show(next: Frame) {
        frame = next;
        shows.forEach((show) => show(next));
      },
    };
  });
  const at = useEffectEvent(frameAt);
  const end = useEffectEvent(onEnd);
  // The size of what moves may be known only now.
  useLayoutEffect(() => {
    if (!running) movement.show(frameAt(0));
  }, [movement, running, frameAt]);
  useEffect(() => {
    if (!running) return;
    const start = performance.now();
    let next = requestAnimationFrame(function draw(now) {
      const time = Math.max(0, now - start) / 1000;
      movement.show(at(Math.min(time, seconds)));
      if (time < seconds) next = requestAnimationFrame(draw);
      else end();
    });
    return () => cancelAnimationFrame(next);
  }, [movement, running, seconds]);
  return movement.frames;
}

function strike(
  element: HTMLElement,
  { opacity, x = 0, y = 0, scaleX = 1, scaleY = 1, turn = 0, sweep }: Pose,
) {
  if (sweep !== undefined) element.style.borderBottomLeftRadius = `${sweep}px`;
  if (opacity !== undefined) element.style.opacity = String(opacity);
  element.style.transform = `translate(${x}px, ${y}px) rotate(${turn}rad) scale(${scaleX}, ${scaleY})`;
}

/** A View that a movement places, frame by frame, without drawing the page again. */
export function FrameView<Frame>({
  frames,
  pose,
  ...props
}: ViewProps & { frames: Frames<Frame>; pose: (frame: Frame) => Pose }) {
  const view = useRef<ComponentRef<typeof View>>(null);
  const place = useEffectEvent((frame: Frame) =>
    strike(view.current as unknown as HTMLElement, pose(frame)),
  );
  // After every drawing, because React writes the style of the View again.
  useLayoutEffect(() => place(frames.now()));
  useLayoutEffect(() => frames.watch((frame) => place(frame)), [frames]);
  return <View ref={view} {...props} />;
}
