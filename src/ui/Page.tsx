import Head from "expo-router/head";
import { type ReactNode, useLayoutEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "./primitives";
import { useWide } from "@/lib/hooks";
import { Docked, DockProvider, useDock } from "./dock";
import { useMenuRoom } from "./menuRoom";
import { Rise } from "./motion";
import { Text } from "./Text";
import { SAFE_TOP, space, TAB_BAR } from "./theme";

export function PageTitle({ children }: { children: string }) {
  return (
    <Head>
      <title>{`${children} · Shoco`}</title>
    </Head>
  );
}

/** Goes under the scrolling content of the page, so it never covers any of it. */
export function PageDock({ children }: { children: ReactNode }) {
  const wide = useWide();
  return (
    <Docked>
      <View style={wide ? styles.dockWide : styles.dockNarrow}>
        <View style={styles.content}>{children}</View>
      </View>
    </Docked>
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
  return stays ? { initial: false } : {};
}

type PageProps = {
  title: string;
  /** Under the title. */
  text?: string;
  /** Above the title, usually a link back. */
  before?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
};

/** The frame of every screen inside the app: heading, actions and scrolling content. */
export function Page({ title, text, before, actions, children }: PageProps) {
  const wide = useWide();
  const { place, docked, slot } = useDock();
  const arrival = useArrival(title);
  const room = useMenuRoom();
  // With a dock, it is the dock that keeps clear of the floating menu.
  const floating = !wide && !docked;
  return (
    <View style={styles.page}>
      <PageTitle>{title}</PageTitle>
      <ScrollView
        {...room}
        style={[styles.fill, floating && styles.stopAbove]}
        contentContainerStyle={[wide ? styles.wide : styles.narrow, floating && styles.endAbove]}
      >
        <View role="main" style={styles.content}>
          <Rise {...arrival} style={styles.top}>
            {before}
            <View style={styles.header}>
              <View style={styles.heading}>
                <Text variant="title" level={1}>
                  {title}
                </Text>
                {text ? <Text tone="muted">{text}</Text> : null}
              </View>
              {actions ? <View style={styles.actions}>{actions}</View> : null}
            </View>
          </Rise>
          <Rise order={1} {...arrival} style={styles.body}>
            <DockProvider value={place}>{children}</DockProvider>
          </Rise>
        </View>
      </ScrollView>
      {slot}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, paddingTop: SAFE_TOP as never },
  fill: { flex: 1 },
  dockWide: { paddingHorizontal: space.xxxl, paddingVertical: space.md },
  dockNarrow: {
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: TAB_BAR.clearance as never,
  },
  stopAbove: { scrollPaddingBottom: TAB_BAR.clearance } as object,
  endAbove: { paddingBottom: `calc(${space.xl}px + ${TAB_BAR.clearance})` as never },
  wide: { paddingHorizontal: space.xxxl, paddingTop: 40, paddingBottom: 80 },
  narrow: { paddingHorizontal: space.lg, paddingTop: space.xl, paddingBottom: space.xxxl },
  content: { width: "100%", maxWidth: 1080, alignSelf: "center", gap: space.xl },
  top: { gap: space.xl },
  body: { gap: space.xl },
  header: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.lg,
  },
  heading: { flexShrink: 1, gap: 2 },
  actions: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm },
});
