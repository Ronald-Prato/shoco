import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { formatDate } from "@shared/dates";
import { misstatesAdvance } from "@shared/invoice/compliance";
import { pdfFileName } from "@shared/invoice/fileName";
import { formatMoney } from "@shared/money";
import { NotFound } from "@/features/shell/NotFound";
import { useI18n } from "@/i18n";
import { saveFile } from "@/lib/browser";
import { useTask, useToday, useWide } from "@/lib/hooks";
import { newKey } from "@/lib/key";
import { Button, IconButton } from "@/ui/Button";
import { ConfirmDialog } from "@/ui/Dialog";
import { Loading, Notice } from "@/ui/Feedback";
import { Headline } from "@/ui/Headline";
import { Icon } from "@/ui/Icon";
import { LoadMore } from "@/ui/LoadMore";
import { Menu, type MenuItem } from "@/ui/Menu";
import { Page } from "@/ui/Page";
import { Text } from "@/ui/Text";
import { TextLink } from "@/ui/TextLink";
import { color, radius, space } from "@/ui/theme";
import { useToast } from "@/ui/Toast";
import { invoiceHref } from "./InvoiceList";
import { ReadablePreview } from "./InvoicePreview";
import { misstatement, PaymentDialog } from "./PaymentDialog";
import { loadPdf } from "./pdfFile";
import { ReplaceDialog } from "./ReplaceDialog";
import { Settlement } from "./Settlement";
import { ShareDialog } from "./ShareDialog";
import { StatusTag } from "./StatusTag";

type Detail = NonNullable<FunctionReturnType<typeof api.invoices.get>>;

const HISTORY_PAGE = { initialNumItems: 10 };

export function InvoiceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const invoice = useQuery(api.invoices.get, { id });
  if (invoice === undefined) return <Loading fill />;
  if (invoice === null) return <NotFound />;
  if (invoice.status === "draft") return <Redirect href={invoiceHref(invoice)} />;
  return <IssuedInvoice key={invoice._id} invoice={invoice} />;
}

function IssuedInvoice({ invoice }: { invoice: Detail }) {
  const { t, locale } = useI18n();
  const wide = useWide();
  const { issued } = useLocalSearchParams<{ issued?: string }>();
  const [open, setOpen] = useState<"share" | "payment" | "prepayment" | "replace" | null>(null);
  const { firstPaidOn, creditedCents, balanceCents } = invoice;
  const number = invoice.number ?? "";
  // One main action at a time: send it first, then wait for the money.
  const shareFirst = Boolean(issued) || balanceCents === 0;
  const { prepaidDate } = invoice.document;
  const misstatedOn =
    firstPaidOn &&
    creditedCents < invoice.totalCents &&
    misstatesAdvance(invoice.document, firstPaidOn)
      ? firstPaidOn
      : null;
  // The document says that it was prepaid, but no money was counted that day.
  const unrecorded =
    prepaidDate && balanceCents > 0 && (!firstPaidOn || firstPaidOn > prepaidDate)
      ? prepaidDate
      : undefined;
  const [download, downloading] = useTask(async () => {
    saveFile(await loadPdf(invoice), pdfFileName(invoice.document));
  });
  const actions = (
    <>
      <Button
        kind={shareFirst ? "primary" : "secondary"}
        icon="share-2"
        label={t.invoice.share}
        onPress={() => setOpen("share")}
      />
      <Button
        kind="secondary"
        icon="download"
        label={t.invoice.download}
        onPress={download}
        loading={downloading}
      />
      <MoreActions invoice={invoice} />
    </>
  );
  return (
    <Page
      title={number}
      text={invoice.document.client.name}
      before={
        <View style={styles.back}>
          <Button small kind="ghost" icon="chevron-left" label={t.nav.invoices} href="/invoices" />
        </View>
      }
      actions={actions}
    >
      {issued && creditedCents === 0 && !misstatedOn ? (
        <View style={styles.issued} role="status">
          <Icon name="circle-check" size={24} tint={color.sea} />
          <View style={styles.flex}>
            <Text variant="heading">{t.invoice.issuedTitle(number)}</Text>
            <Text>{t.invoice.issuedText}</Text>
          </View>
        </View>
      ) : null}
      {misstatedOn || unrecorded ? (
        <Notice tone="warning">
          {misstatedOn ? (
            <>
              <Text variant="strong">{misstatement(invoice, misstatedOn, t, locale)}</Text>
              {unrecorded ? <Text>{t.invoice.bothDays}</Text> : null}
              <Text>{creditedCents > 0 ? t.replace.credited : t.replace.why}</Text>
            </>
          ) : unrecorded ? (
            <Text>{t.invoice.prepaidText(formatDate(unrecorded, locale))}</Text>
          ) : null}
          <View style={styles.noticeActions}>
            {unrecorded ? (
              <Button
                small
                kind="secondary"
                label={t.invoice.recordPrepayment}
                onPress={() => setOpen("prepayment")}
              />
            ) : null}
            {misstatedOn && creditedCents === 0 ? (
              <Button
                small
                kind="secondary"
                label={t.replace.start}
                onPress={() => setOpen("replace")}
              />
            ) : null}
          </View>
        </Notice>
      ) : null}
      <View style={wide ? styles.columns : styles.stack}>
        <View style={wide ? styles.side : undefined}>
          <Money invoice={invoice} quiet={shareFirst} onRecord={() => setOpen("payment")} />
          <Payments invoice={invoice} />
          <Credits invoice={invoice} />
          <History invoice={invoice} />
        </View>
        <View style={[styles.preview, wide && styles.previewWide]}>
          <ReadablePreview
            document={invoice.document}
            logo={invoice.logo}
            label={t.invoice.previewLabel(number)}
          />
        </View>
      </View>
      {open === "share" ? (
        <ShareDialog
          invoiceId={invoice._id}
          shareToken={invoice.shareToken}
          source={invoice}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {open === "payment" || open === "prepayment" ? (
        <PaymentDialog
          invoice={invoice}
          receivedOn={open === "prepayment" ? unrecorded : undefined}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {open === "replace" && misstatedOn ? (
        <ReplaceDialog
          invoice={invoice}
          paidOn={misstatedOn}
          onClose={() => setOpen(null)}
          onDone={() => setOpen(null)}
        />
      ) : null}
    </Page>
  );
}

function MoreActions({ invoice }: { invoice: Detail }) {
  const { t } = useI18n();
  const router = useRouter();
  const { notify } = useToast();
  const duplicate = useMutation(api.invoices.duplicate);
  const startCredit = useMutation(api.invoices.startCredit);
  const unshare = useMutation(api.invoices.unshare);
  const [copyInto] = useTask(async (copy: typeof duplicate | typeof startCredit) => {
    const key = newKey();
    await copy({ id: invoice._id, key });
    router.push({ pathname: "/editor/[key]", params: { key } });
  });
  const [stopSharing] = useTask(async () => {
    await unshare({ id: invoice._id });
    notify(t.invoice.sharingOff);
  });
  const items: MenuItem[] = [];
  if (invoice.kind === "invoice") {
    items.push({ icon: "copy", label: t.invoice.duplicate, onPress: () => copyInto(duplicate) });
    if (invoice.creditedCents < invoice.totalCents) {
      items.push({ icon: "undo-2", label: t.invoice.credit, onPress: () => copyInto(startCredit) });
    }
  }
  if (invoice.shareToken) {
    items.push({ icon: "link", label: t.invoice.stopSharing, onPress: stopSharing });
  }
  return <Menu label={t.common.more} items={items} />;
}

function Money({
  invoice,
  quiet,
  onRecord,
}: {
  invoice: Detail;
  /** Another action on the page matters more right now. */
  quiet: boolean;
  onRecord: () => void;
}) {
  const { t, locale } = useI18n();
  const today = useToday();
  const money = (cents: number) => formatMoney(cents, invoice.currency, locale);
  const { balanceCents, dueDate, totalCents, paidCents, creditedCents } = invoice;
  if (invoice.kind === "credit") {
    return (
      <View style={styles.block}>
        <StatusTag status={invoice.status} balanceCents={0} />
        <Headline>{money(-totalCents)}</Headline>
        {invoice.creditOf ? (
          <TextLink
            href={{ pathname: "/invoices/[id]", params: { id: invoice.creditOf.invoiceId } }}
          >
            {t.invoice.corrects(invoice.creditOf.number)}
          </TextLink>
        ) : null}
      </View>
    );
  }
  const settled = balanceCents === 0;
  return (
    <View style={styles.block}>
      <StatusTag status={invoice.status} dueDate={dueDate} balanceCents={balanceCents} />
      <View>
        <Text tone="muted">
          {balanceCents > 0
            ? t.invoice.balance
            : balanceCents < 0
              ? t.invoice.refundDue
              : creditedCents > 0
                ? t.invoice.netTotal
                : t.invoice.total}
        </Text>
        <Headline>{money(settled ? totalCents - creditedCents : Math.abs(balanceCents))}</Headline>
        {balanceCents > 0 && dueDate ? (
          <Text tone={dueDate < today ? "danger" : "muted"}>
            {(dueDate < today ? t.invoice.overdueSince : t.invoice.dueOn)(
              formatDate(dueDate, locale),
            )}
          </Text>
        ) : null}
      </View>
      {creditedCents > 0 || (!settled && paidCents !== 0) ? (
        <Settlement {...{ totalCents, creditedCents, paidCents }} currency={invoice.currency} />
      ) : null}
      {invoice.replacedBy ? (
        <TextLink
          href={{ pathname: "/invoices/[id]", params: { id: invoice.replacedBy.invoiceId } }}
        >
          {t.replace.by(invoice.replacedBy.number)}
        </TextLink>
      ) : null}
      {settled ? null : (
        <Button
          icon="banknote"
          kind={quiet ? "secondary" : "primary"}
          label={balanceCents > 0 ? t.invoice.recordPayment : t.invoice.recordRefund}
          onPress={onRecord}
          stretch
        />
      )}
    </View>
  );
}

function Payments({ invoice }: { invoice: Detail }) {
  const { t, locale } = useI18n();
  const { notify } = useToast();
  const remove = useMutation(api.payments.remove);
  const [removing, setRemoving] = useState<Id<"payments"> | null>(null);
  const [confirm, busy] = useTask(async () => {
    if (!removing) return;
    await remove({ id: removing });
    setRemoving(null);
    notify(t.invoice.paymentRemoved);
  });
  const { results, status, loadMore } = usePaginatedQuery(
    api.payments.listByInvoice,
    { invoiceId: invoice._id },
    HISTORY_PAGE,
  );
  if (results.length === 0) return null;
  return (
    <View style={styles.block}>
      <Text variant="heading" level={2}>
        {t.invoice.payments}
      </Text>
      {results.map((payment) => (
        <View key={payment._id} style={styles.payment}>
          <View style={styles.flex}>
            <Text variant="strong">
              {formatMoney(payment.amountCents, invoice.currency, locale)}
            </Text>
            <Text variant="small" tone="muted">
              {[
                payment.amountCents < 0 ? t.invoice.refund : null,
                formatDate(payment.date, locale),
                payment.method && t.payment.methods[payment.method],
                payment.reference,
              ]
                .filter(Boolean)
                .join(" · ")}
            </Text>
          </View>
          <IconButton
            icon="trash-2"
            label={t.invoice.removePayment}
            onPress={() => setRemoving(payment._id)}
          />
        </View>
      ))}
      <LoadMore status={status} loadMore={loadMore} />
      <ConfirmDialog
        visible={removing !== null}
        title={t.invoice.removePaymentTitle}
        confirmLabel={t.invoice.removePayment}
        danger
        loading={busy}
        onClose={() => setRemoving(null)}
        onConfirm={confirm}
      >
        <Text>{t.invoice.removePaymentText}</Text>
      </ConfirmDialog>
    </View>
  );
}

function Credits({ invoice }: { invoice: Detail }) {
  const { t, locale } = useI18n();
  const { results, status, loadMore } = usePaginatedQuery(
    api.invoices.listCredits,
    { id: invoice._id },
    HISTORY_PAGE,
  );
  if (results.length === 0) return null;
  return (
    <View style={styles.block}>
      <Text variant="heading" level={2}>
        {t.invoice.creditNotes}
      </Text>
      {results.map((credit) => (
        <View key={credit._id} style={styles.line}>
          <TextLink href={invoiceHref(credit)}>{credit.number ?? t.status.draft}</TextLink>
          <Text>{formatMoney(-credit.totalCents, invoice.currency, locale)}</Text>
        </View>
      ))}
      <LoadMore status={status} loadMore={loadMore} />
    </View>
  );
}

function History({ invoice }: { invoice: Detail }) {
  const { t, locale } = useI18n();
  const { results, status, loadMore } = usePaginatedQuery(
    api.invoices.listEvents,
    { id: invoice._id },
    HISTORY_PAGE,
  );
  const when = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Aruba",
  });
  const channels: Partial<Record<string, string>> = t.invoice.channels;
  return (
    <View style={styles.block}>
      <Text variant="heading" level={2}>
        {t.invoice.history}
      </Text>
      <View role="list" style={styles.events}>
        {results.map((event) => {
          const handoff = event.type === "handedOff" ? channels[event.detail ?? ""] : undefined;
          return (
            <View key={event._id} role="listitem" style={styles.event}>
              <View style={styles.eventDot} />
              <Text variant="small" style={styles.flex}>
                {handoff ?? [t.invoice.events[event.type], event.detail].filter(Boolean).join(" ")}
                {event.amountCents !== null && event.type !== "issued"
                  ? ` · ${formatMoney(event.amountCents, invoice.currency, locale)}`
                  : ""}
              </Text>
              <Text variant="small" tone="faint">
                {when.format(event.at)}
              </Text>
            </View>
          );
        })}
      </View>
      <LoadMore status={status} loadMore={loadMore} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  back: { alignSelf: "flex-start", marginLeft: -space.md, marginBottom: -space.md },
  noticeActions: { flexDirection: "row", flexWrap: "wrap", gap: space.sm, paddingTop: space.xs },
  issued: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.lg,
    padding: space.lg,
    borderRadius: radius.md,
    backgroundColor: color.seaSoft,
  },
  columns: { flexDirection: "row-reverse", alignItems: "flex-start", gap: space.xxl },
  stack: { gap: space.xl },
  side: { width: 340 },
  preview: { padding: space.lg, borderRadius: radius.lg, backgroundColor: color.canvas },
  previewWide: { flex: 1, padding: space.xxl },
  block: {
    gap: space.md,
    paddingBottom: space.xl,
    marginBottom: space.xl,
    borderBottomWidth: 1,
    borderBottomColor: color.line,
  },
  line: { flexDirection: "row", justifyContent: "space-between", gap: space.md },
  payment: { flexDirection: "row", alignItems: "center", gap: space.sm },
  events: { gap: space.md },
  event: { flexDirection: "row", alignItems: "center", gap: space.md },
  eventDot: { width: 7, height: 7, borderRadius: radius.pill, backgroundColor: color.sea },
});
