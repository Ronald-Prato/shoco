import type { FunctionReturnType } from "convex/server";
import { StyleSheet, View } from "react-native";
import type { api } from "@convex/_generated/api";
import { formatDate } from "@shared/dates";
import { formatMoney } from "@shared/money";
import { useI18n } from "@/i18n";
import { useWide } from "@/lib/hooks";
import { List, ListRow } from "@/ui/List";
import { Text } from "@/ui/Text";
import { space } from "@/ui/theme";
import { StatusTag } from "./StatusTag";

export type InvoiceSummary = FunctionReturnType<typeof api.invoices.list>["page"][number];

/** Drafts open in the editor, everything else opens the document. */
export function invoiceHref(invoice: { _id: string; key: string; status: string }) {
  return invoice.status === "draft"
    ? ({ pathname: "/editor/[key]", params: { key: invoice.key } } as const)
    : ({ pathname: "/invoices/[id]", params: { id: invoice._id } } as const);
}

export function InvoiceList({
  invoices,
  label,
  showClient = true,
}: {
  invoices: readonly InvoiceSummary[];
  label: string;
  showClient?: boolean;
}) {
  const { t } = useI18n();
  const wide = useWide();
  return (
    <View>
      {wide ? (
        <View style={styles.head} aria-hidden>
          <Text variant="label" tone="faint" style={styles.main}>
            {showClient ? t.invoices.client : t.invoices.title}
          </Text>
          <Text variant="label" tone="faint" style={styles.date}>
            {t.invoices.date}
          </Text>
          <Text variant="label" tone="faint" style={styles.date}>
            {t.invoices.due}
          </Text>
          <Text variant="label" tone="faint" style={styles.status}>
            {t.invoices.status}
          </Text>
          <Text variant="label" tone="faint" align="right" style={styles.amount}>
            {t.invoices.amount}
          </Text>
        </View>
      ) : null}
      <List label={label}>
        {invoices.map((invoice) => (
          <ListRow key={invoice._id} href={invoiceHref(invoice)}>
            <Row invoice={invoice} wide={wide} showClient={showClient} />
          </ListRow>
        ))}
      </List>
    </View>
  );
}

function Row({
  invoice,
  wide,
  showClient,
}: {
  invoice: InvoiceSummary;
  wide: boolean;
  showClient: boolean;
}) {
  const { t, locale } = useI18n();
  const number = invoice.number ?? t.status.draft;
  const client = invoice.clientName ?? t.invoices.noClient;
  const date = (value: string | null) => (value ? formatDate(value, locale) : "–");
  const sign = invoice.kind === "credit" ? -1 : 1;
  const money = (cents: number) => formatMoney(cents, invoice.currency, locale);
  // What is left matters more than the total, once they are different.
  const partial = invoice.balanceCents !== 0 && invoice.balanceCents !== invoice.totalCents;
  const amount = (
    <>
      <Text variant="strong" align="right" lines={1}>
        {money(partial ? invoice.balanceCents : sign * invoice.totalCents)}
      </Text>
      {partial ? (
        <Text variant="small" tone="muted" align="right" lines={1}>
          {t.invoices.ofTotal(money(invoice.totalCents))}
        </Text>
      ) : null}
    </>
  );
  const about = [
    showClient ? number : null,
    invoice.status === "draft" ? invoice.subject : null,
    showClient && !wide ? date(invoice.issueDate) : null,
  ];
  const names = (
    <View style={styles.main}>
      <Text variant="strong" lines={1}>
        {showClient ? client : number}
      </Text>
      <Text variant="small" tone="muted" lines={1}>
        {about.filter(Boolean).join(" · ")}
      </Text>
    </View>
  );
  const tag = (
    <StatusTag
      status={invoice.status}
      dueDate={invoice.dueDate}
      balanceCents={invoice.balanceCents}
    />
  );
  if (!wide) {
    return (
      <>
        {names}
        <View style={styles.end}>
          {amount}
          <View>{tag}</View>
        </View>
      </>
    );
  }
  return (
    <>
      {names}
      <Text tone="muted" style={styles.date}>
        {date(invoice.issueDate)}
      </Text>
      <Text tone="muted" style={styles.date}>
        {date(invoice.dueDate)}
      </Text>
      <View style={styles.status}>{tag}</View>
      <View style={styles.amount}>{amount}</View>
    </>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", gap: space.lg, paddingBottom: space.sm },
  main: { flex: 1, minWidth: 0 },
  date: { width: 112 },
  status: { width: 138 },
  amount: { width: 160 },
  end: { alignItems: "flex-end", gap: 4 },
});
