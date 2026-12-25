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
import { newToken } from "@/lib/key";
import { Dialog } from "@/ui/Dialog";
import { Icon, type IconName } from "@/ui/Icon";
import { List, ListRow } from "@/ui/List";
import { Text } from "@/ui/Text";
import { color, radius, space } from "@/ui/theme";
import { useToast } from "@/ui/Toast";
import { loadPdf, type PdfSource } from "./pdfFile";

type Channel = "whatsapp" | "email" | "file";
type Props = {
  invoiceId: Id<"invoices">;
  /** Of the public link, if there is one already. */
  shareToken: string | null;
  source: PdfSource;
  onClose: () => void;
};

/** Mounted while it is open, so the file is ready before a button is pressed. */
export function ShareDialog({ invoiceId, shareToken, source, onClose }: Props) {
  const { t } = useI18n();
  const { notify, reportError } = useToast();
  const share = useMutation(api.invoices.share);
  const recordHandoff = useMutation(api.invoices.recordHandoff);
  const [fresh] = useState(newToken);
  const token = shareToken ?? fresh;
  const url = `${window.location.origin}/i/${token}`;
  const [pdf, setPdf] = useState<Blob | null>(null);
  const [prepared] = useState(source);

  // Browsers only open windows and share sheets right after a press, never after a download.
  useEffect(() => {
    let open = true;
    if (canShareFiles()) {
      loadPdf(prepared)
        .then((file) => open && setPdf(file))
        .catch((error: unknown) => console.error(error));
    }
    return () => {
      open = false;
    };
  }, [prepared]);

  const { client, issuer, number = "" } = source.document;
  const from = issuer.tradeName ?? issuer.legalName;
  /** The link only starts to work once it is used for something. */
  const activate = () => {
    if (!shareToken) share({ id: invoiceId, token }).catch(reportError);
  };
  const handedOff = (channel: Channel) => {
    recordHandoff({ id: invoiceId, channel }).catch(reportError);
  };
  const [sendFile] = useTask(async () => {
    if (pdf && (await shareFile(pdf, pdfFileName(source.document)))) handedOff("file");
  });
  const [copy] = useTask(async () => {
    activate();
    if (await copyText(url)) notify(t.share.copied);
  });
  const message = t.share.message(number, from, url);
  return (
    <Dialog visible title={t.share.title} onClose={onClose}>
      <List label={t.share.title}>
        <Option
          icon="message-circle"
          label={t.share.whatsapp}
          detail={client.phone}
          onPress={() => {
            activate();
            openLink(whatsappLink(client.phone, message));
            handedOff("whatsapp");
          }}
        />
        <Option
          icon="mail"
          label={t.share.email}
          detail={client.email}
          onPress={() => {
            activate();
            openLink(mailLink(client.email, t.share.subject(number, from), message));
            handedOff("email");
          }}
        />
        {canShareFiles() ? (
          <Option icon="file-text" label={t.share.file} ready={pdf !== null} onPress={sendFile} />
        ) : null}
        <Option icon="copy" label={t.share.copy} onPress={copy} />
        <Option
          icon="external-link"
          label={t.share.open}
          onPress={() => {
            activate();
            openLink(url);
          }}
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
  ready = true,
  onPress,
}: {
  icon: IconName;
  label: string;
  detail?: string;
  ready?: boolean;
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
