import { useQuery } from "convex/react";
import Head from "expo-router/head";
import { useLocalSearchParams } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { api } from "@convex/_generated/api";
import { formatDate } from "@shared/dates";
import { pdfFileName } from "@shared/invoice/fileName";
import { formatMoney } from "@shared/money";
import { LanguageSwitch } from "@/features/shell/LanguageSwitch";
import { useI18n } from "@/i18n";
import { saveFile } from "@/lib/browser";
import { useTask, useWide } from "@/lib/hooks";
import { Button } from "@/ui/Button";
import { EmptyState, Loading } from "@/ui/Feedback";
import { PageTitle } from "@/ui/Page";
import { Text } from "@/ui/Text";
import { TextLink } from "@/ui/TextLink";
import { color, radius, space } from "@/ui/theme";
import { ReadablePreview } from "./InvoicePreview";
import { InvoiceText } from "./InvoiceText";
import { loadPdf } from "./pdfFile";
import { Settlement } from "./Settlement";

/** What a customer opens from the link: the amount, the document and the PDF. */
export function PublicInvoiceScreen() {
  const { t, locale } = useI18n();
  const wide = useWide();
  const { token } = useLocalSearchParams<{ token: string }>();
  const shared = useQuery(api.sharedInvoices.get, { token });
  const [download, downloading] = useTask(async () => {
    if (shared) saveFile(await loadPdf(shared), pdfFileName(shared.document));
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
  const { totalCents } = document.totals;
  const money = (cents: number) => formatMoney(cents, currency, locale);
  const state =
    document.kind === "credit"
      ? t.status.issued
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
      <View role="main" style={styles.main}>
        <View style={styles.header}>
          <View>
            <Text variant="heading" level={1}>
              {`${number} · ${t.publicInvoice.from(issuer.tradeName ?? issuer.legalName)}`}
            </Text>
            <Text variant="title">
              {money(balanceCents > 0 ? balanceCents : totalCents - creditedCents)}
            </Text>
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
        {creditedCents > 0 || (balanceCents > 0 && paidCents > 0) ? (
          <View style={styles.settlement}>
            <Settlement {...{ totalCents, creditedCents, paidCents, currency }} />
          </View>
        ) : null}
        {wide ? null : (
          <View style={styles.card}>
            <InvoiceText document={document} />
          </View>
        )}
        <ReadablePreview
          document={document}
          logo={shared.logo}
          label={t.invoice.previewLabel(number)}
          textShown={!wide}
        />
        <View style={styles.footer}>
          <TextLink small href="/">
            {t.publicInvoice.madeWith}
          </TextLink>
          <LanguageSwitch />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  gone: { flex: 1, justifyContent: "center" },
  scroll: { flex: 1, backgroundColor: color.canvas },
  page: { padding: space.lg, paddingVertical: space.xxl },
  main: { width: "100%", maxWidth: 760, alignSelf: "center", gap: space.xl },
  header: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.lg,
  },
  settlement: { width: "100%", maxWidth: 400 },
  card: { padding: space.lg, borderRadius: radius.md, backgroundColor: color.surface },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
});
