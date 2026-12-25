import Head from "expo-router/head";
import type { ReactNode } from "react";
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
  return (
    <ScrollView style={styles.scroll} contentContainerStyle={wide ? styles.wide : styles.narrow}>
      <PageTitle>{title}</PageTitle>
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
        {children}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // A control that takes the focus stops above the bar that saves the settings.
  scroll: { flex: 1, scrollPaddingBottom: 96 } as object,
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
