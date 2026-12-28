import { useEffect, useState } from "react";
import { siteUrl } from "@/lib/device";
import { StyleSheet, View } from "@/ui/primitives";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { pdfFileName } from "@shared/invoice/fileName";
import { mailLink, whatsappLink } from "@shared/links";
import { useI18n } from "@/i18n";
import { canShareFiles, copyText, openLink, shareFile } from "@/lib/browser";
import { useTask } from "@/lib/hooks";
import { newToken } from "@/lib/key";
import { useMutation, useQueuedMutation } from "@/lib/online";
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
  const recordHandoff = useQueuedMutation(api.invoices.recordHandoff);
  const [fresh] = useState(newToken);
  const token = shareToken ?? fresh;
  const url = `${siteUrl()}/i/${token}`;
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
  /** The link is only created once it is used for something, and not used until it works. */
  const activate = async () => {
    if (!shareToken) await share({ id: invoiceId, token });
    return url;
  };
  const handedOff = (channel: Channel) => {
    recordHandoff({ id: invoiceId, channel }).catch(reportError);
  };
  const [sendFile] = useTask(async () => {
    if (pdf && (await shareFile(pdf, pdfFileName(source.document)))) handedOff("file");
  });
  const [copy, copying] = useTask(async () => {
    if (await copyText(activate())) notify(t.share.copied);
  });
  const [open, opening] = useTask(async (link: string, channel?: Channel) => {
    await activate();
    // After waiting for long, the browser wants another press. The link is ready by then.
    if (!openLink(link)) notify(t.share.blocked, "error");
    else if (channel) handedOff(channel);
  });
  const activating = !shareToken && (copying || opening);
  const message = t.share.message(number, from, url);
  return (
    <Dialog visible title={t.share.title} onClose={onClose} busy={activating}>
      <List label={t.share.title}>
        <Option
          icon="message-circle"
          label={t.share.whatsapp}
          detail={client.phone}
          ready={!activating}
          onPress={() => open(whatsappLink(client.phone, message), "whatsapp")}
        />
        <Option
          icon="mail"
          label={t.share.email}
          detail={client.email}
          ready={!activating}
          onPress={() =>
            open(mailLink(client.email, t.share.subject(number, from), message), "email")
          }
        />
        {canShareFiles() ? (
          <Option icon="file-text" label={t.share.file} ready={pdf !== null} onPress={sendFile} />
        ) : null}
        <Option icon="copy" label={t.share.copy} ready={!activating} onPress={copy} />
        <Option
          icon="external-link"
          label={t.share.open}
          ready={!activating}
          onPress={() => open(url)}
        />
      </List>
      <Text variant="small" tone="muted" live>
        {activating ? t.share.activating : t.share.linkText}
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
        <Icon name={icon} tint={color.accent} />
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
    backgroundColor: color.accentSoft,
  },
  text: { flex: 1, gap: space.xs / 2 },
  waiting: { opacity: 0.4 },
});
