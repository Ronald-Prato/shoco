import { useQuery } from "convex/react";
import { useLocalSearchParams } from "expo-router";
import Head from "expo-router/head";
import { useMemo } from "react";
import { ScrollView, StyleSheet, View } from "@/ui/primitives";
import { api } from "@convex/_generated/api";
import { LanguageSwitch } from "@/features/shell/LanguageSwitch";
import { useI18n } from "@/i18n";
import { useTask } from "@/lib/hooks";
import { Button } from "@/ui/Button";
import { EmptyState, Loading } from "@/ui/Feedback";
import { Rise } from "@/ui/motion";
import { PageTitle } from "@/ui/Page";
import { TextLink } from "@/ui/TextLink";
import { color, SAFE_TOP, space } from "@/ui/theme";
import { PAPER_WIDTH } from "./Paper";
import { downloadReceipt, receiptUrl } from "./receiptFile";
import { ReceiptPaper } from "./ReceiptPaper";

/** What a customer opens with the QR code: the receipt and its PDF. */
export function PublicReceiptScreen() {
  const { t } = useI18n();
  const { token } = useLocalSearchParams<{ token: string }>();
  const shared = useQuery(api.receipts.shared, { token });
  const document = useMemo(() => shared && { ...shared, url: receiptUrl(token) }, [shared, token]);
  const [download, downloading] = useTask(async () => {
    if (document) await downloadReceipt(document);
  });
  if (document === undefined) return <Loading fill />;
  if (document === null) {
    return (
      <View role="main" style={styles.gone}>
        <EmptyState icon="link" title={t.publicInvoice.goneTitle} text={t.publicInvoice.goneText} />
      </View>
    );
  }
  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.page}>
      <PageTitle>{document.number}</PageTitle>
      <Head>
        <meta name="robots" content="noindex" />
      </Head>
      <View role="main" style={styles.main}>
        <Rise>
          <ReceiptPaper document={document} label={t.invoice.previewLabel(document.number)} />
        </Rise>
        <Rise order={2} style={styles.narrow}>
          <Button
            icon="download"
            label={t.invoice.download}
            onPress={download}
            loading={downloading}
            stretch
          />
          <View style={styles.footer}>
            <TextLink small href="/">
              {t.publicInvoice.madeWith}
            </TextLink>
            <LanguageSwitch />
          </View>
        </Rise>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  gone: { flex: 1, justifyContent: "center" },
  scroll: { flex: 1, paddingTop: SAFE_TOP as never, backgroundColor: color.canvas },
  page: { paddingVertical: space.xl, paddingHorizontal: space.md },
  main: { gap: space.sm },
  narrow: { width: "100%", maxWidth: PAPER_WIDTH, alignSelf: "center", gap: space.lg },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
});
