import { useMutation } from "convex/react";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { pdfFileName } from "@shared/invoice/fileName";
import { mailLink, whatsappLink } from "@shared/links";
import { useI18n } from "@/i18n";
import { canShareFiles, copyText, openLink, shareFile } from "@/lib/browser";
import { useTask } from "@/lib/hooks";
import { Dialog } from "@/ui/Dialog";
import { Icon, type IconName } from "@/ui/Icon";
import { List, ListRow } from "@/ui/List";
import { Text } from "@/ui/Text";
import { color, radius, space } from "@/ui/theme";
import { useToast } from "@/ui/Toast";
import { loadPdf, type PdfSource } from "./pdfFile";

type Channel = "whatsapp" | "email" | "file";
type Props = { invoiceId: Id<"invoices">; source: PdfSource; onClose: () => void };

/** Mounted while it is open, so the link and the file are ready before a button is pressed. */
export function ShareDialog({ invoiceId, source, onClose }: Props) {
  const { t } = useI18n();
  const { notify, reportError } = useToast();
  const share = useMutation(api.invoices.share);
  const recordHandoff = useMutation(api.invoices.recordHandoff);
  const [url, setUrl] = useState<string | null>(null);
  const [pdf, setPdf] = useState<Blob | null>(null);
  const [prepared] = useState(source);

  // Browsers only open windows and share sheets right after a press, never after a download.
  useEffect(() => {
    let open = true;
    share({ id: invoiceId })
      .then((token) => open && setUrl(`${window.location.origin}/i/${token}`))
      .catch(reportError);
    if (canShareFiles()) {
      loadPdf(prepared)
        .then((file) => open && setPdf(file))
        .catch((error: unknown) => console.error(error));
    }
    return () => {
      open = false;
    };
  }, [share, invoiceId, prepared, reportError]);

  const { client, issuer, number = "" } = source.document;
  const from = issuer.tradeName ?? issuer.legalName;
  const handedOff = (channel: Channel) => {
    recordHandoff({ id: invoiceId, channel }).catch(reportError);
  };
  const [sendFile] = useTask(async () => {
    if (pdf && (await shareFile(pdf, pdfFileName(source.document)))) handedOff("file");
  });
  const [copy] = useTask(async () => {
    if (!url) return;
    if (await copyText(url)) notify(t.share.copied);
  });
  const message = url ? t.share.message(number, from, url) : "";
  return (
    <Dialog visible title={t.share.title} onClose={onClose}>
      <List label={t.share.title}>
        <Option
          icon="message-circle"
          label={t.share.whatsapp}
          detail={client.phone}
          ready={url !== null}
          onPress={() => {
            openLink(whatsappLink(client.phone, message));
            handedOff("whatsapp");
          }}
        />
        <Option
          icon="mail"
          label={t.share.email}
          detail={client.email}
          ready={url !== null}
          onPress={() => {
            openLink(mailLink(client.email, t.share.subject(number, from), message));
            handedOff("email");
          }}
        />
        {canShareFiles() ? (
          <Option icon="file-text" label={t.share.file} ready={pdf !== null} onPress={sendFile} />
        ) : null}
        <Option icon="copy" label={t.share.copy} ready={url !== null} onPress={copy} />
        <Option
          icon="external-link"
          label={t.share.open}
          ready={url !== null}
          onPress={() => url && openLink(url)}
        />
      </List>
      <Text variant="small" tone="muted">
        {t.share.linkText}
      </Text>
    </Dialog>
  );
}

function Option({
  icon,
  label,
  detail,
  ready,
  onPress,
}: {
  icon: IconName;
  label: string;
  detail?: string;
  ready: boolean;
  onPress: () => void;
}) {
  return (
    <ListRow onPress={ready ? onPress : undefined}>
      <View style={[styles.icon, !ready && styles.waiting]}>
        <Icon name={icon} tint={color.sea} />
      </View>
      <View style={[styles.text, !ready && styles.waiting]}>
        <Text variant="strong">{label}</Text>
        {detail ? (
          <Text variant="small" tone="muted" lines={1}>
            {detail}
          </Text>
        ) : null}
      </View>
    </ListRow>
  );
}

const styles = StyleSheet.create({
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.seaSoft,
  },
  text: { flex: 1, gap: space.xs / 2 },
  waiting: { opacity: 0.4 },
});
