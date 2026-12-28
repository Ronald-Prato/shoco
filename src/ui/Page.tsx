import Head from "expo-router/head";
import { createContext, type ReactNode, use, useLayoutEffect, useState } from "react";
import { useWide } from "@/lib/hooks";
import { useCollapse } from "./collapse";
import { Docked, DockProvider, useDock } from "./dock";
import { Loading } from "./Feedback";
import { BAR, Head as Night, type HeadProps, SWEEP } from "./Head";
import { useMenuRoom } from "./menuRoom";
import { Rise } from "./motion";
import { ScrollView, StyleSheet, View } from "./primitives";
import Svg, { Path } from "./svg";
import { color, onNight, SAFE_TOP, space, TAB_BAR } from "./theme";

export function PageTitle({ children }: { children: string }) {
  return (
    <Head>
      <title>{`${children} · Shoco`}</title>
    </Head>
  );
}

/** Whether the page is one task, with nothing floating over it. */
const Alone = createContext(false);

/**
 * The night at the bottom of a page, with what the page is for. It goes under the scrolling
 * content, so it never covers any of it.
 */
export function PageDock({ children }: { children: ReactNode }) {
  return (
    <Docked>
      <Dock floating={!use(Alone)}>{children}</Dock>
    </Docked>
  );
}

/** What PageDock looks like, for a page that puts it in its place by itself. */
export function Dock({ floating = false, children }: { floating?: boolean; children: ReactNode }) {
  const wide = useWide();
  const covered = floating && !wide;
  return (
    <Rise from={32} {...onNight} style={styles.dock}>
      <Svg width={SWEEP} height={SWEEP + 1} aria-hidden style={styles.dockCorner}>
        <Path
          d={`M${SWEEP} 0V${SWEEP + 1}H0V${SWEEP}A${SWEEP} ${SWEEP} 0 0 0 ${SWEEP} 0Z`}
          fill={color.night}
        />
      </Svg>
      <View
        style={[
          styles.content,
          wide ? styles.dockWide : styles.dockNarrow,
          covered && styles.dockCovered,
        ]}
      >
        {children}
      </View>
    </Rise>
  );
}

/** The title of the page on screen. */
let onScreen: string | null = null;

/** From one section of a page to another, what stays the same does not come in again. */
function useArrival(title: string) {
  const [stays] = useState(() => onScreen === title);
  useLayoutEffect(() => {
    onScreen = title;
    return () => {
      onScreen = null;
    };
  }, [title]);
  return stays ? { initial: false as const } : {};
}

type PageProps = Omit<HeadProps, "children" | "arrival" | "width"> & {
  /** On the night, under the title: the sections of the page, or what matters most in it. */
  head?: ReactNode;
  children: ReactNode;
  /** One task, which has the screen to itself. Its route is outside of the menu. */
  task?: boolean;
  /** How wide what is on the sheet gets. */
  width?: number;
};

/** The frame of every screen: a night that folds, and a sheet that scrolls under it. */
export function Page({ head, children, task = false, width = 1080, ...night }: PageProps) {
  const { title } = night;
  const wide = useWide();
  const { place, docked, slot } = useDock();
  const arrival = useArrival(title);
  const room = useMenuRoom();
  const { scroller, collapse } = useCollapse(BAR);
  // With a dock, it is the dock that keeps clear of the floating menu.
  const floating = !wide && !docked && !task;
  return (
    <Alone value={task}>
      <View style={styles.page}>
        <PageTitle>{title}</PageTitle>
        <ScrollView
          {...room}
          ref={scroller}
          onScroll={(event) => {
            room.onScroll?.(event);
            collapse.onScroll(event.nativeEvent.contentOffset.y);
          }}
          style={[styles.sheet, floating && styles.stopAbove]}
          contentContainerStyle={styles.all}
        >
          <View role="main" style={styles.all}>
            <Night {...night} width={width} compact={task} collapse={collapse} arrival={arrival}>
              {head}
            </Night>
            <Rise
              order={1}
              {...arrival}
              style={[
                styles.content,
                wide ? styles.wide : styles.narrow,
                { maxWidth: width + 2 * (wide ? space.xxxl : space.lg) },
                floating && styles.endAbove,
              ]}
            >
              <DockProvider value={place}>{children}</DockProvider>
            </Rise>
          </View>
        </ScrollView>
        {slot}
      </View>
    </Alone>
  );
}

/** The same frame while it is not known what goes in it. */
export function LoadingPage() {
  const wide = useWide();
  const { collapse } = useCollapse(BAR);
  return (
    <View style={styles.page}>
      <View style={[styles.sheet, wide && styles.sheetWide]}>
        <Night title=" " collapse={collapse}>
          <View style={styles.unknown} />
        </Night>
        <Loading fill />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The night goes on behind the bar of the phone.
  page: { flex: 1, paddingTop: SAFE_TOP as never, backgroundColor: color.night },
  sheet: {
    flex: 1,
    backgroundColor: color.canvas,
    // What gets the focus does not stop under the bar.
    scrollPaddingTop: BAR + space.lg,
  } as object,
  sheetWide: { minWidth: 0 },
  all: { flexGrow: 1 },
  stopAbove: { scrollPaddingBottom: TAB_BAR.clearance } as object,
  endAbove: { paddingBottom: `calc(${space.xl}px + ${TAB_BAR.clearance})` as never },
  content: { width: "100%", alignSelf: "center", gap: space.xl },
  wide: { paddingHorizontal: space.xxxl, paddingTop: space.xxl, paddingBottom: 80 },
  narrow: { paddingHorizontal: space.lg, paddingTop: space.xl, paddingBottom: space.xxxl },
  unknown: { height: 44 },
  dock: { zIndex: 2, borderTopLeftRadius: SWEEP, backgroundColor: color.night },
  dockCorner: { position: "absolute", right: 0, bottom: "100%", marginBottom: -1 },
  dockWide: { paddingHorizontal: space.xxxl, paddingVertical: space.lg },
  dockNarrow: {
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    paddingBottom: TAB_BAR.bottom as never,
  },
  dockCovered: { paddingBottom: TAB_BAR.clearance as never },
});
