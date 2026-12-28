import { useQuery } from "convex/react";
import { useLocalSearchParams } from "expo-router";
import Head from "expo-router/head";
import { useMemo } from "react";
import { StyleSheet, View } from "@/ui/primitives";
import { api } from "@convex/_generated/api";
import { formatMoney } from "@shared/money";
import { Gone } from "@/features/shell/Gone";
import { LanguageSwitch } from "@/features/shell/LanguageSwitch";
import { useI18n } from "@/i18n";
import { useTask } from "@/lib/hooks";
import { Button } from "@/ui/Button";
import { Headline } from "@/ui/Headline";
import { LoadingPage, Page, PageDock } from "@/ui/Page";
import { TextLink } from "@/ui/TextLink";
import { PAPER_WIDTH } from "./Paper";
import { downloadReceipt, receiptUrl } from "./receiptFile";
import { ReceiptPaper } from "./ReceiptPaper";

/** What a customer opens with the QR code: the receipt and its PDF. */
export function PublicReceiptScreen() {
  const { t, locale } = useI18n();
  const { token } = useLocalSearchParams<{ token: string }>();
  const shared = useQuery(api.receipts.shared, { token });
  const document = useMemo(() => shared && { ...shared, url: receiptUrl(token) }, [shared, token]);
  const [download, downloading] = useTask(async () => {
    if (document) await downloadReceipt(document);
  });
  if (document === undefined) return <LoadingPage />;
  if (document === null) return <Gone />;
  const { number, issuer, voided } = document;
  const total = formatMoney(document.totalCents, document.currency, locale);
  return (
    <Page
      task
      title={issuer.tradeName ?? issuer.legalName}
      text={voided ? `${number} · ${t.receipts.voided}` : number}
      actions={<LanguageSwitch />}
      head={<Headline>{total}</Headline>}
      width={PAPER_WIDTH}
    >
      <Head>
        <meta name="robots" content="noindex" />
      </Head>
      <ReceiptPaper document={document} label={t.invoice.previewLabel(number)} />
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
  footer: { alignItems: "center" },
  download: { width: "100%", maxWidth: PAPER_WIDTH, alignSelf: "center" },
});
