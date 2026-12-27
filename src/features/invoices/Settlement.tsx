import { StyleSheet, View } from "@/ui/primitives";
import type { Settlement as Amounts } from "@shared/invoice/totals";
import type { Currency } from "@shared/invoice/model";
import { formatMoney } from "@shared/money";
import { useI18n } from "@/i18n";
import { Text } from "@/ui/Text";
import { space } from "@/ui/theme";

/** How the total, the credit notes and the payments lead to what is left. */
export function Settlement({
  totalCents,
  creditedCents,
  paidCents,
  currency,
}: Amounts & { currency: Currency }) {
  const { t, locale } = useI18n();
  const rows = [
    { label: t.invoice.total, cents: totalCents },
    { label: t.invoice.credited, cents: -creditedCents },
    { label: t.invoice.paid, cents: -paidCents },
  ].filter(({ cents }) => cents !== 0);
  return (
    <View style={styles.rows}>
      {rows.map(({ label, cents }) => (
        <View key={label} style={styles.row}>
          <Text tone="muted">{label}</Text>
          <Text>{formatMoney(cents, currency, locale)}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  rows: { gap: space.xs },
  row: { flexDirection: "row", justifyContent: "space-between", gap: space.md },
});
