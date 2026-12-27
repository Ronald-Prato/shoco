import type { FunctionReturnType } from "convex/server";
import type { api } from "@convex/_generated/api";
import { formatDate, timeInAruba, todayInAruba } from "@shared/dates";
import { formatMoney } from "@shared/money";
import { useI18n } from "@/i18n";
import { List, ListRow } from "@/ui/List";
import { StyleSheet, View } from "@/ui/primitives";
import { Text } from "@/ui/Text";

type ReceiptSummary = FunctionReturnType<typeof api.receipts.list>["page"][number];

export function ReceiptList({
  receipts,
  showCustomer = true,
}: {
  receipts: readonly ReceiptSummary[];
  showCustomer?: boolean;
}) {
  const { t, locale } = useI18n();
  const r = t.receipts;
  return (
    <List label={r.title}>
      {receipts.map((receipt) => {
        const { _id, number, issuedAt, voided, customer, firstLine, otherLines } = receipt;
        const when = `${formatDate(todayInAruba(issuedAt), locale)}, ${timeInAruba(issuedAt)}`;
        return (
          <ListRow key={_id} href={{ pathname: "/receipts/[id]", params: { id: _id } }}>
            <View style={styles.main}>
              <Text variant="strong" lines={1}>
                {otherLines > 0 ? `${firstLine} ${r.andMore(otherLines)}` : firstLine}
              </Text>
              <Text variant="small" tone="muted" lines={1}>
                {[number, showCustomer && customer, when].filter(Boolean).join(" · ")}
              </Text>
            </View>
            <View style={styles.end}>
              <Text
                variant="strong"
                tone={voided ? "faint" : "ink"}
                style={voided && styles.voided}
              >
                {formatMoney(receipt.totalCents, receipt.currency, locale)}
              </Text>
              {voided ? (
                <Text variant="small" tone="danger">
                  {r.voided}
                </Text>
              ) : null}
            </View>
          </ListRow>
        );
      })}
    </List>
  );
}

const styles = StyleSheet.create({
  main: { flex: 1, minWidth: 0 },
  end: { alignItems: "flex-end" },
  voided: { textDecorationLine: "line-through" },
});
