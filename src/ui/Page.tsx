import Head from "expo-router/head";
import { createContext, type ReactNode, use, useLayoutEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ScrollView, StyleSheet, View } from "react-native";
import { useWide } from "@/lib/hooks";
import { Rise } from "./motion";
import { Text } from "./Text";
import { space, TAB_BAR } from "./theme";

export function PageTitle({ children }: { children: string }) {
  return (
    <Head>
      <title>{`${children} · Shoco`}</title>
    </Head>
  );
}

type DockPlace = { element: Element | null; setDocked: (docked: boolean) => void };
const Dock = createContext<DockPlace>({ element: null, setDocked: () => {} });

/** Goes under the scrolling content of the page, so it never covers any of it. */
export function PageDock({ children }: { children: ReactNode }) {
  const { element, setDocked } = use(Dock);
  const wide = useWide();
  useLayoutEffect(() => {
    setDocked(true);
    return () => setDocked(false);
  }, [setDocked]);
  const content = (
    <View style={wide ? styles.dockWide : styles.dockNarrow}>
      <View style={styles.content}>{children}</View>
    </View>
  );
  return element && createPortal(content, element);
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
  const [element, setElement] = useState<Element | null>(null);
  const [docked, setDocked] = useState(false);
  const arrival = useArrival(title);
  const dock = useMemo(() => ({ element, setDocked }), [element]);
  // With a dock, it is the dock that keeps clear of the floating menu.
  const floating = !wide && !docked;
  return (
    <View style={styles.fill}>
      <PageTitle>{title}</PageTitle>
      <ScrollView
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
            <Dock value={dock}>{children}</Dock>
          </Rise>
        </View>
      </ScrollView>
      <div ref={setElement} />
    </View>
  );
}

const styles = StyleSheet.create({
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
