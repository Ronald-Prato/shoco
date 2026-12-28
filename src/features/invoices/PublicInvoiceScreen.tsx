import { useQuery } from "convex/react";
import Head from "expo-router/head";
import { useLocalSearchParams } from "expo-router";
import { StyleSheet, View } from "@/ui/primitives";
import { api } from "@convex/_generated/api";
import { formatDate } from "@shared/dates";
import { pdfFileName } from "@shared/invoice/fileName";
import { formatMoney } from "@shared/money";
import { Gone } from "@/features/shell/Gone";
import { LanguageSwitch } from "@/features/shell/LanguageSwitch";
import { useI18n } from "@/i18n";
import { saveFile } from "@/lib/browser";
import { useTask } from "@/lib/hooks";
import { Card } from "@/ui/Card";
import { Button } from "@/ui/Button";
import { Notice } from "@/ui/Feedback";
import { Headline } from "@/ui/Headline";
import { LoadingPage, Page, PageDock } from "@/ui/Page";
import { Text } from "@/ui/Text";
import { TextLink } from "@/ui/TextLink";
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
  if (shared === undefined) return <LoadingPage />;
  if (shared === null) return <Gone />;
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
    <Page
      task
      title={`${number} · ${t.publicInvoice.from(from)}`}
      actions={<LanguageSwitch />}
      head={
        <View>
          <Headline>
            {money(balanceCents === 0 ? totalCents - creditedCents : Math.abs(balanceCents))}
          </Headline>
          <Text tone="muted">
            {balanceCents > 0 && dueDate
              ? `${state} · ${t.invoice.dueOn(formatDate(dueDate, locale))}`
              : state}
          </Text>
        </View>
      }
      width={760}
    >
      <Head>
        <meta name="robots" content="noindex" />
      </Head>
      {shared.replacedBy ? (
        <Notice tone="warning">
          <Text variant="strong">{t.replace.by(shared.replacedBy)}</Text>
          <Text>{t.publicInvoice.askForNew(from)}</Text>
        </Notice>
      ) : null}
      {creditedCents > 0 || (balanceCents !== 0 && paidCents > 0) ? (
        <Card style={styles.settlement}>
          <Settlement {...{ totalCents, creditedCents, paidCents, currency }} />
        </Card>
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
      </View>
      <PageDock>
        <View style={styles.download}>
          <Button
            kind="brand"
            icon="download"
            label={t.invoice.download}
            onPress={download}
            loading={downloading}
            stretch
          />
        </View>
      </PageDock>
    </Page>
  );
}

const styles = StyleSheet.create({
  settlement: { width: "100%", maxWidth: 400 },
  footer: { alignItems: "center" },
  download: { width: "100%", maxWidth: 400, alignSelf: "center" },
});
