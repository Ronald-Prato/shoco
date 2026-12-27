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
  useLayoutEffect,
  useRef,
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
  const still = useSyncExternalStore(watchStill, prefersStill);
  return (
    <MotionConfig transition={{ duration: TIME.move, ease: EASE }} skipAnimations={still}>
      {children}
    </MotionConfig>
  );
}

type MotionViewProps = Omit<ViewProps, "style" | "children" | keyof MotionProps> &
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

/** Slides out of the slot of the printer, a little at a time. */
export const printing = StyleSheet.create({
  on: {
    animationKeyframes: {
      from: { transform: "translateY(-100%)" },
      to: { transform: "translateY(0)" },
    },
    animationDuration: "900ms",
    animationTimingFunction: "steps(14, end)",
  } as object,
}).on;
