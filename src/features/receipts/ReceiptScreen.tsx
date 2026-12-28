import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { StyleSheet, View } from "@/ui/primitives";
import { api } from "@convex/_generated/api";
import { formatMoney } from "@shared/money";
import { whatsappLink } from "@shared/links";
import { NotFound } from "@/features/shell/NotFound";
import { useI18n } from "@/i18n";
import { copyText, openLink } from "@/lib/browser";
import { useTask } from "@/lib/hooks";
import { useMutation } from "@/lib/online";
import { Button } from "@/ui/Button";
import { ConfirmDialog } from "@/ui/Dialog";
import { Loading } from "@/ui/Feedback";
import { Menu, type MenuItem } from "@/ui/Menu";
import { Page } from "@/ui/Page";
import { Text } from "@/ui/Text";
import { TextLink } from "@/ui/TextLink";
import { space } from "@/ui/theme";
import { useToast } from "@/ui/Toast";
import { Desk } from "./Desk";
import { PAPER_WIDTH } from "./Paper";
import { downloadReceipt, receiptUrl } from "./receiptFile";
import { ReceiptPaper } from "./ReceiptPaper";

type Detail = NonNullable<FunctionReturnType<typeof api.receipts.get>>;

export function ReceiptScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const receipt = useQuery(api.receipts.get, { id });
  if (receipt === undefined) return <Loading fill />;
  if (receipt === null) return <NotFound />;
  return <Receipt key={receipt._id} receipt={receipt} />;
}

function Receipt({ receipt }: { receipt: Detail }) {
  const { t, locale } = useI18n();
  const r = t.receipts;
  const { notify } = useToast();
  const { new: fresh } = useLocalSearchParams<{ new?: string }>();
  const { shareToken, clientId } = receipt;
  const url = shareToken ? receiptUrl(shareToken) : undefined;
  const document = useMemo(() => ({ ...receipt.document, url }), [receipt.document, url]);
  const { number, issuer, voided } = document;
  const [voiding, setVoiding] = useState(false);
  const unshare = useMutation(api.receipts.unshare);
  const [download, downloading] = useTask(() => downloadReceipt(document));
  const [copy] = useTask(async () => {
    if (url && (await copyText(Promise.resolve(url)))) notify(t.share.copied);
  });
  const [turnOff] = useTask(async () => {
    await unshare({ id: receipt._id });
    notify(t.invoice.sharingOff);
  });
  const send = () => {
    if (!url) return;
    const message = r.message(issuer.tradeName ?? issuer.legalName, url);
    if (!openLink(whatsappLink(undefined, message))) notify(t.share.blocked, "error");
  };
  const menu: MenuItem[] = [
    ...(clientId
      ? [
          {
            label: r.seeClient,
            icon: "users",
            href: { pathname: "/clients/[id]", params: { id: clientId } },
          } satisfies MenuItem,
        ]
      : []),
    ...(url
      ? [{ label: t.invoice.stopSharing, icon: "link", onPress: turnOff } satisfies MenuItem]
      : []),
    ...(voided
      ? []
      : [
          {
            label: r.void,
            icon: "undo-2",
            danger: true,
            onPress: () => setVoiding(true),
          } satisfies MenuItem,
        ]),
  ];
  const total = formatMoney(document.totalCents, document.currency, locale);
  return (
    <Page
      title={number}
      text={voided ? `${total} · ${r.voided}` : total}
      before={
        <TextLink small href="/receipts">
          {r.title}
        </TextLink>
      }
      actions={
        <>
          <Button kind="brand" icon="receipt" label={t.nav.newReceipt} href="/receipts/new" />
          <Menu label={t.common.more} items={menu} />
        </>
      }
    >
      <Desk>
        <View style={styles.actions}>
          {url && !voided ? (
            <Text tone="muted" align="center">
              {r.scan}
            </Text>
          ) : null}
          <View style={styles.buttons}>
            {url ? (
              <>
                <Button small icon="message-circle" label={t.share.whatsapp} onPress={send} />
                <Button small kind="secondary" icon="copy" label={t.share.copy} onPress={copy} />
              </>
            ) : null}
            <Button
              small
              kind="secondary"
              icon="download"
              label={r.pdf}
              onPress={download}
              loading={downloading}
            />
          </View>
        </View>
        <ReceiptPaper
          document={document}
          label={t.invoice.previewLabel(number)}
          printing={Boolean(fresh)}
          sound
        />
      </Desk>
      {voiding ? <VoidDialog receipt={receipt} onClose={() => setVoiding(false)} /> : null}
    </Page>
  );
}

function VoidDialog({ receipt, onClose }: { receipt: Detail; onClose: () => void }) {
  const { t } = useI18n();
  const r = t.receipts;
  const { notify } = useToast();
  const cancel = useMutation(api.receipts.cancel);
  const [confirm, busy] = useTask(async () => {
    await cancel({ id: receipt._id });
    notify(r.voidDone);
    onClose();
  });
  return (
    <ConfirmDialog
      visible
      danger
      title={r.voidTitle(receipt.document.number)}
      confirmLabel={r.void}
      onClose={onClose}
      onConfirm={confirm}
      loading={busy}
    >
      <Text>{r.voidText}</Text>
    </ConfirmDialog>
  );
}

const styles = StyleSheet.create({
  actions: { width: "100%", maxWidth: PAPER_WIDTH, alignSelf: "center", gap: space.md },
  buttons: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: space.sm,
  },
});
