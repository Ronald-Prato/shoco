import { ScrollView, StyleSheet, View } from "@/ui/primitives";
import { formatDate } from "@shared/dates";
import { LEGAL_REVIEWED, TERMS_VERSION } from "@shared/legal";
import { LanguageSwitch } from "@/features/shell/LanguageSwitch";
import { type Dictionary, type Locale, useI18n } from "@/i18n";
import { saveFile } from "@/lib/browser";
import { Button } from "@/ui/Button";
import { Notice } from "@/ui/Feedback";
import { Logo } from "@/ui/Logo";
import { Rise } from "@/ui/motion";
import { PageTitle } from "@/ui/Page";
import { Text } from "@/ui/Text";
import { TextLink } from "@/ui/TextLink";
import { SAFE_TOP, space } from "@/ui/theme";
import { privacyEn } from "./privacy.en";
import { privacyEs } from "./privacy.es";
import { privacyPap } from "./privacy.pap";
import { termsEn } from "./terms.en";
import { termsEs } from "./terms.es";
import { termsPap } from "./terms.pap";
import type { LegalText } from "./types";

const TERMS: Record<Locale, LegalText> = { en: termsEn, es: termsEs, pap: termsPap };
const PRIVACY: Record<Locale, LegalText> = { en: privacyEn, es: privacyEs, pap: privacyPap };

export function TermsScreen() {
  const { t, locale } = useI18n();
  return (
    <LegalPage
      name="terms"
      text={TERMS[locale]}
      other={{ href: "/privacy", label: t.landing.privacy }}
    />
  );
}

export function PrivacyScreen() {
  const { t, locale } = useI18n();
  return (
    <LegalPage
      name="privacy"
      text={PRIVACY[locale]}
      other={{ href: "/terms", label: t.landing.terms }}
    />
  );
}

/** Article 6 of AB 2020 no. 157: the reader must be able to store the text. */
function asPlainText(text: LegalText, locale: Locale, { legal }: Dictionary): string {
  const sections = text.sections.map(({ title, body }) => {
    const lines = body.map((part) =>
      typeof part === "string" ? part : part.map((entry) => `- ${entry}`).join("\n"),
    );
    return [title, ...lines].join("\n\n");
  });
  const version = legal.updated(formatDate(TERMS_VERSION, locale));
  const notice = LEGAL_REVIEWED ? [] : [legal.draftNotice];
  return [text.title, version, ...notice, text.intro, ...sections].join("\n\n\n");
}

function LegalPage({
  name,
  text,
  other,
}: {
  /** Of the file that keeps a copy. */
  name: "terms" | "privacy";
  text: LegalText;
  other: { href: "/terms" | "/privacy"; label: string };
}) {
  const { t, locale } = useI18n();
  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.page}>
      <PageTitle>{text.title}</PageTitle>
      <View style={styles.top}>
        <Logo />
        <LanguageSwitch />
      </View>
      <Rise role="main" style={styles.main}>
        <View style={styles.block}>
          <Text variant="title" level={1}>
            {text.title}
          </Text>
          <Text tone="muted">{t.legal.updated(formatDate(TERMS_VERSION, locale))}</Text>
        </View>
        {LEGAL_REVIEWED ? null : <Notice tone="warning">{t.legal.draftNotice}</Notice>}
        <Text style={styles.reading}>{text.intro}</Text>
        {text.sections.map((section) => (
          <View key={section.title} style={styles.block}>
            <Text variant="heading" level={2}>
              {section.title}
            </Text>
            {section.body.map((part, index) =>
              typeof part === "string" ? (
                <Text key={index} style={styles.reading}>
                  {part}
                </Text>
              ) : (
                <View key={index} role="list" style={styles.list}>
                  {part.map((entry) => (
                    <View key={entry} role="listitem" style={styles.bullet}>
                      <Text style={styles.reading}>•</Text>
                      <Text style={[styles.reading, styles.flex]}>{entry}</Text>
                    </View>
                  ))}
                </View>
              ),
            )}
          </View>
        ))}
        <View style={styles.footer}>
          <Button
            small
            kind="secondary"
            icon="download"
            label={t.legal.save}
            onPress={() =>
              saveFile(
                new Blob([asPlainText(text, locale, t)], { type: "text/plain;charset=utf-8" }),
                `shoco-${name}-${TERMS_VERSION}-${locale}.txt`,
              )
            }
          />
          <TextLink href={other.href}>{other.label}</TextLink>
          <TextLink href="/">{t.common.goHome}</TextLink>
        </View>
      </Rise>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { flex: 1, paddingTop: SAFE_TOP as never },
  page: { padding: space.xl, paddingBottom: 80, gap: space.xxl },
  top: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  main: { width: "100%", maxWidth: 720, alignSelf: "center", gap: space.xxl },
  block: { gap: space.md },
  reading: { fontSize: 16, lineHeight: 26 },
  list: { gap: space.sm },
  bullet: { flexDirection: "row", gap: space.md },
  footer: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.xl },
});
