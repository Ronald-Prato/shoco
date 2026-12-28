import { useMemo } from "react";
import { sampleReceipt } from "@shared/receipt/fixture";
import { ReceiptPaper } from "@/features/receipts/ReceiptPaper";
import { PAPER_WIDTH } from "@/features/receipts/Paper";
import { GoogleButton } from "@/features/session/GoogleButton";
import { TestSignIn, testSignInEnabled } from "@/features/session/TestSignIn";
import { LanguageSwitch } from "@/features/shell/LanguageSwitch";
import { useI18n } from "@/i18n";
import { siteUrl } from "@/lib/device";
import { useWide } from "@/lib/hooks";
import { Card } from "@/ui/Card";
import { Icon } from "@/ui/Icon";
import { Logo } from "@/ui/Logo";
import { Rise } from "@/ui/motion";
import { Page } from "@/ui/Page";
import { StyleSheet, View } from "@/ui/primitives";
import { Text } from "@/ui/Text";
import { TextLink } from "@/ui/TextLink";
import { alwaysLight, color, radius, space } from "@/ui/theme";

export function Landing() {
  const { t } = useI18n();
  const wide = useWide();
  const pitch = (
    <View style={[styles.pitch, wide && styles.pitchWide]}>
      <Text variant="display" level={1} style={wide ? styles.titleWide : styles.titleNarrow}>
        {t.landing.title}
      </Text>
      <Text tone="muted" style={styles.text}>
        {t.landing.text}
      </Text>
      <View style={styles.signIn}>
        <View {...alwaysLight}>
          <GoogleButton />
        </View>
        {testSignInEnabled ? <TestSignIn /> : null}
        <Text variant="small" tone="faint">
          {t.landing.agree}
        </Text>
      </View>
    </View>
  );
  return (
    <Page
      task
      titled
      title={t.landing.title}
      brand={<Logo />}
      actions={<LanguageSwitch />}
      head={
        wide ? (
          <View style={styles.hero}>
            {pitch}
            <Showcase />
          </View>
        ) : (
          pitch
        )
      }
    >
      {wide ? null : <Showcase />}
      <View style={styles.points}>
        {t.landing.points.map((point, index) => (
          <Rise key={point.title} order={2 + index} style={styles.point}>
            <Card style={styles.card}>
              <View style={styles.check}>
                <Icon name="check" size={16} tint={color.accent} />
              </View>
              <Text variant="heading" level={2}>
                {point.title}
              </Text>
              <Text tone="muted">{point.text}</Text>
            </Card>
          </Rise>
        ))}
      </View>
      <View role="contentinfo" style={styles.legal}>
        <TextLink small href="/terms">
          {t.landing.terms}
        </TextLink>
        <TextLink small href="/privacy">
          {t.landing.privacy}
        </TextLink>
      </View>
    </Page>
  );
}

/** A real receipt from the real engine. */
function Showcase() {
  const { t, locale } = useI18n();
  const document = useMemo(
    // Receipts are not written in Spanish: the law asks for Dutch, Papiamento or English.
    () => sampleReceipt({ url: siteUrl(), language: locale === "pap" ? "pap" : "en" }),
    [locale],
  );
  return (
    <View style={styles.showcase}>
      <ReceiptPaper document={document} label={t.receipts.sample} printing />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: "row", alignItems: "center", gap: space.xxxl, paddingBottom: space.xl },
  pitch: { gap: space.md, paddingTop: space.sm, paddingBottom: space.md },
  pitchWide: { flex: 1, maxWidth: 560, gap: space.lg },
  titleNarrow: { fontSize: 34, lineHeight: 39 },
  titleWide: { fontSize: 52, lineHeight: 57, letterSpacing: -1.6 },
  text: { fontSize: 17, lineHeight: 26 },
  signIn: { gap: space.md, marginTop: space.sm },
  showcase: { flex: 1, width: "100%", maxWidth: PAPER_WIDTH, alignSelf: "center" },
  points: { flexDirection: "row", flexWrap: "wrap", gap: space.lg },
  point: { flexGrow: 1, flexShrink: 1, flexBasis: 280 },
  card: { flexGrow: 1, gap: space.sm },
  check: {
    width: 36,
    height: 36,
    marginBottom: space.xs,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.accentSoft,
  },
  legal: { flexDirection: "row", gap: space.xl },
});
