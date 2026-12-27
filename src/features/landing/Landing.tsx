import { useMemo } from "react";
import { siteUrl } from "@/lib/device";
import { ScrollView, StyleSheet, View } from "@/ui/primitives";
import { sampleReceipt } from "@shared/receipt/fixture";
import { ReceiptPaper } from "@/features/receipts/ReceiptPaper";
import { GoogleButton } from "@/features/session/GoogleButton";
import { TestSignIn, testSignInEnabled } from "@/features/session/TestSignIn";
import { LanguageSwitch } from "@/features/shell/LanguageSwitch";
import { useI18n } from "@/i18n";
import { useWide } from "@/lib/hooks";
import { Icon } from "@/ui/Icon";
import { Logo } from "@/ui/Logo";
import { Rise } from "@/ui/motion";
import { PageTitle } from "@/ui/Page";
import { Text } from "@/ui/Text";
import { TextLink } from "@/ui/TextLink";
import { color, radius, SAFE_TOP, space } from "@/ui/theme";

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
          <Rise>
            <Text variant="display" level={1} style={wide ? undefined : styles.titleNarrow}>
              {t.landing.title}
            </Text>
          </Rise>
          <Rise order={1}>
            <Text tone="muted" style={styles.text}>
              {t.landing.text}
            </Text>
          </Rise>
          <Rise order={2} style={styles.signIn}>
            <GoogleButton />
            {testSignInEnabled ? <TestSignIn /> : null}
            <Text variant="small" tone="faint">
              {t.landing.agree}
            </Text>
          </Rise>
          <View style={styles.points}>
            {t.landing.points.map((point, index) => (
              <Rise key={point.title} order={3 + index} style={styles.point}>
                <View style={styles.check}>
                  <Icon name="check" size={14} tint={color.onSun} />
                </View>
                <View style={styles.pointText}>
                  <Text variant="strong">{point.title}</Text>
                  <Text tone="muted">{point.text}</Text>
                </View>
              </Rise>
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

/** A real receipt from the real engine. */
function Showcase({ wide }: { wide: boolean }) {
  const { t, locale } = useI18n();
  const document = useMemo(
    // Receipts are not written in Spanish: the law asks for Dutch, Papiamento or English.
    () => sampleReceipt({ url: siteUrl(), language: locale === "pap" ? "pap" : "en" }),
    [locale],
  );
  return (
    <View style={[styles.showcase, wide && styles.showcaseWide]}>
      <ReceiptPaper document={document} label={t.receipts.sample} printing />
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, paddingTop: SAFE_TOP as never },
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
    backgroundColor: color.seaSoft,
    padding: space.xl,
    alignItems: "center",
    justifyContent: "center",
  },
  showcaseWide: { flex: 1 },
});
