import { useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { sampleDocument } from "@shared/invoice/fixture";
import { DEFAULT_BRANDING } from "@shared/invoice/model";
import { AccentPicker } from "@/features/company/DesignEditor";
import { InvoicePreview } from "@/features/invoices/InvoicePreview";
import { GoogleButton } from "@/features/session/GoogleButton";
import { TestSignIn, testSignInEnabled } from "@/features/session/TestSignIn";
import { LanguageSwitch } from "@/features/shell/LanguageSwitch";
import { useI18n } from "@/i18n";
import { useWide } from "@/lib/hooks";
import { Icon } from "@/ui/Icon";
import { Logo } from "@/ui/Logo";
import { PageTitle } from "@/ui/Page";
import { Text } from "@/ui/Text";
import { TextLink } from "@/ui/TextLink";
import { color, radius, space } from "@/ui/theme";

export function Landing() {
  const { t } = useI18n();
  const wide = useWide();
  return (
    <ScrollView style={styles.scroll} contentContainerStyle={wide ? styles.wide : styles.narrow}>
      <PageTitle>{t.landing.title}</PageTitle>
      <View style={[styles.side, wide && styles.sideWide]}>
        <View style={styles.top}>
          <Logo />
          <LanguageSwitch />
        </View>
        <View role="main" style={styles.main}>
          <Text variant="display" level={1} style={wide ? undefined : styles.titleNarrow}>
            {t.landing.title}
          </Text>
          <Text tone="muted" style={styles.text}>
            {t.landing.text}
          </Text>
          <View style={styles.signIn}>
            <GoogleButton />
            {testSignInEnabled ? <TestSignIn /> : null}
            <Text variant="small" tone="faint">
              {t.landing.agree}
            </Text>
          </View>
          <View style={styles.points}>
            {t.landing.points.map((point) => (
              <View key={point.title} style={styles.point}>
                <View style={styles.check}>
                  <Icon name="check" size={14} />
                </View>
                <View style={styles.pointText}>
                  <Text variant="strong">{point.title}</Text>
                  <Text tone="muted">{point.text}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>
        <View role="contentinfo" style={styles.legal}>
          <TextLink small href="/terms">
            {t.landing.terms}
          </TextLink>
          <TextLink small href="/privacy">
            {t.landing.privacy}
          </TextLink>
        </View>
      </View>
      <Showcase wide={wide} />
    </ScrollView>
  );
}

/** A real invoice from the real engine, to try a colour before signing in. */
function Showcase({ wide }: { wide: boolean }) {
  const { t } = useI18n();
  const [accent, setAccent] = useState(DEFAULT_BRANDING.accent);
  const document = useMemo(
    () => sampleDocument({ branding: { ...DEFAULT_BRANDING, template: "band", accent } }),
    [accent],
  );
  return (
    <View style={[styles.showcase, wide && styles.showcaseWide]}>
      <View style={[styles.sample, wide && styles.sampleWide]}>
        <InvoicePreview document={document} logo={null} label={t.editor.preview} />
      </View>
      <View style={styles.dock}>
        <AccentPicker compact value={accent} onChange={setAccent} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  wide: { flexDirection: "row", minHeight: "100%" },
  narrow: {},
  side: { padding: space.xl, gap: space.xxl },
  sideWide: {
    flex: 1,
    paddingHorizontal: 56,
    paddingVertical: space.xxl,
    justifyContent: "space-between",
  },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  main: { gap: space.lg, maxWidth: 520 },
  titleNarrow: { fontSize: 34, lineHeight: 39 },
  text: { fontSize: 17, lineHeight: 26 },
  signIn: { gap: space.md, marginTop: space.sm },
  points: { gap: space.lg, marginTop: space.xl },
  point: { flexDirection: "row", gap: space.md },
  pointText: { flex: 1 },
  check: {
    width: 22,
    height: 22,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.sun,
  },
  legal: { flexDirection: "row", gap: space.xl },
  showcase: {
    overflow: "hidden",
    backgroundColor: color.seaSoft,
    padding: space.xl,
    gap: space.xl,
    alignItems: "center",
  },
  showcaseWide: { flex: 1, paddingTop: 72, paddingBottom: space.xxl, justifyContent: "flex-end" },
  sample: { width: "100%", maxWidth: 620 },
  sampleWide: { position: "absolute", top: 72, width: "88%" },
  dock: {
    padding: space.md,
    borderRadius: radius.pill,
    backgroundColor: color.surface,
    boxShadow: "0 4px 16px rgba(19, 33, 30, 0.10)",
  },
});
