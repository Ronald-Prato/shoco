import Head from "expo-router/head";
import { createContext, type ReactNode, use, useState } from "react";
import { createPortal } from "react-dom";
import { ScrollView, StyleSheet, View } from "react-native";
import { useWide } from "@/lib/hooks";
import { Text } from "./Text";
import { space } from "./theme";

export function PageTitle({ children }: { children: string }) {
  return (
    <Head>
      <title>{`${children} · Shoco`}</title>
    </Head>
  );
}

const Dock = createContext<Element | null>(null);

/** Goes under the scrolling content of the page, so it never covers any of it. */
export function PageDock({ children }: { children: ReactNode }) {
  const dock = use(Dock);
  const wide = useWide();
  const content = (
    <View style={wide ? styles.dockWide : styles.dockNarrow}>
      <View style={styles.content}>{children}</View>
    </View>
  );
  return dock && createPortal(content, dock);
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
  const [dock, setDock] = useState<Element | null>(null);
  return (
    <View style={styles.fill}>
      <PageTitle>{title}</PageTitle>
      <ScrollView style={styles.fill} contentContainerStyle={wide ? styles.wide : styles.narrow}>
        <View role="main" style={styles.content}>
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
          <Dock value={dock}>{children}</Dock>
        </View>
      </ScrollView>
      <div ref={setDock} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  dockWide: { paddingHorizontal: space.xxxl, paddingVertical: space.md },
  dockNarrow: { paddingHorizontal: space.lg, paddingVertical: space.md },
  wide: { paddingHorizontal: space.xxxl, paddingTop: 40, paddingBottom: 80 },
  narrow: { paddingHorizontal: space.lg, paddingTop: space.xl, paddingBottom: space.xxxl },
  content: { width: "100%", maxWidth: 1080, alignSelf: "center", gap: space.xl },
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
