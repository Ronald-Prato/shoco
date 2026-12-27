import { useQuery } from "convex/react";
import Head from "expo-router/head";
import { useLocalSearchParams } from "expo-router";
import { ScrollView, StyleSheet, View } from "@/ui/primitives";
import { api } from "@convex/_generated/api";
import { formatDate } from "@shared/dates";
import { pdfFileName } from "@shared/invoice/fileName";
import { formatMoney } from "@shared/money";
import { LanguageSwitch } from "@/features/shell/LanguageSwitch";
import { useI18n } from "@/i18n";
import { saveFile } from "@/lib/browser";
import { useTask } from "@/lib/hooks";
import { Button } from "@/ui/Button";
import { EmptyState, Loading, Notice } from "@/ui/Feedback";
import { Headline } from "@/ui/Headline";
import { Rise } from "@/ui/motion";
import { PageTitle } from "@/ui/Page";
import { Text } from "@/ui/Text";
import { TextLink } from "@/ui/TextLink";
import { color, SAFE_TOP, space } from "@/ui/theme";
import { ReadablePreview } from "./InvoicePreview";
import { loadPdf } from "./pdfFile";
import { Settlement } from "./Settlement";

/** What a customer opens from the link: the amount, the document and the PDF. */
export function PublicInvoiceScreen() {
  const { t, locale } = useI18n();
  const { token } = useLocalSearchParams<{ token: string }>();
  const shared = useQuery(api.sharedInvoices.get, { token });
  const [download, downloading] = useTask(async () => {
    if (shared) await saveFile(await loadPdf(shared), pdfFileName(shared.document));
  });
  if (shared === undefined) return <Loading fill />;
  if (shared === null) {
    return (
      <View role="main" style={styles.gone}>
        <EmptyState icon="link" title={t.publicInvoice.goneTitle} text={t.publicInvoice.goneText} />
      </View>
    );
  }
  const { document, balanceCents, status, paidCents, creditedCents } = shared;
  const { issuer, currency, dueDate, number = "" } = document;
  const from = issuer.tradeName ?? issuer.legalName;
  const { totalCents } = document.totals;
  const money = (cents: number) => formatMoney(cents, currency, locale);
  const state =
    document.kind === "credit"
      ? t.status.issued
      : balanceCents < 0
        ? t.publicInvoice.toRefund
        : status === "credited"
          ? t.publicInvoice.credited
          : balanceCents > 0
            ? t.publicInvoice.toPay
            : t.publicInvoice.paid;
  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.page}>
      <PageTitle>{number}</PageTitle>
      <Head>
        <meta name="robots" content="noindex" />
      </Head>
      <Rise role="main" style={styles.main}>
        <View style={styles.header}>
          <View style={styles.heading}>
            <Text variant="heading" level={1}>
              {`${number} · ${t.publicInvoice.from(from)}`}
            </Text>
            <Headline variant="title">
              {money(balanceCents === 0 ? totalCents - creditedCents : Math.abs(balanceCents))}
            </Headline>
            <Text tone="muted">
              {balanceCents > 0 && dueDate
                ? `${state} · ${t.invoice.dueOn(formatDate(dueDate, locale))}`
                : state}
            </Text>
          </View>
          <Button
            icon="download"
            label={t.invoice.download}
            onPress={download}
            loading={downloading}
          />
        </View>
        {shared.replacedBy ? (
          <Notice tone="warning">
            <Text variant="strong">{t.replace.by(shared.replacedBy)}</Text>
            <Text>{t.publicInvoice.askForNew(from)}</Text>
          </Notice>
        ) : null}
        {creditedCents > 0 || (balanceCents !== 0 && paidCents > 0) ? (
          <View style={styles.settlement}>
            <Settlement {...{ totalCents, creditedCents, paidCents, currency }} />
          </View>
        ) : null}
        <ReadablePreview
          document={document}
          logo={shared.logo}
          label={t.invoice.previewLabel(number)}
        />
        <View style={styles.footer}>
          <TextLink small href="/">
            {t.publicInvoice.madeWith}
          </TextLink>
          <LanguageSwitch />
        </View>
      </Rise>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  gone: { flex: 1, justifyContent: "center" },
  scroll: { flex: 1, paddingTop: SAFE_TOP as never, backgroundColor: color.canvas },
  page: { padding: space.lg, paddingVertical: space.xxl },
  main: { width: "100%", maxWidth: 760, alignSelf: "center", gap: space.xl },
  header: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.lg,
  },
  /** Takes what the button leaves, and a line of its own when that is little. */
  heading: { flexGrow: 1, flexShrink: 1, flexBasis: 300 },
  settlement: { width: "100%", maxWidth: 400 },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
});
