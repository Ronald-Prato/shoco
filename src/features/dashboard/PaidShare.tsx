import { StyleSheet, View } from "@/ui/primitives";
import { formatMoney } from "@shared/money";
import type { SalesSummary } from "@shared/receipt/sales";
import { useI18n } from "@/i18n";
import { MotionView, TIME } from "@/ui/motion";
import { Text } from "@/ui/Text";
import { color, radius, space } from "@/ui/theme";
import { Card } from "./Card";

/** How much of what was invoiced is paid by now. An invoice, unlike a receipt, may not be. */
export function PaidShare({ paidCents, owedCents }: Pick<SalesSummary, "paidCents" | "owedCents">) {
  const { t, locale } = useI18n();
  const d = t.dashboard;
  const total = paidCents + owedCents;
  if (total <= 0) return null;
  const paid = Math.round((paidCents / total) * 100);
  const rows = [
    { name: d.paid, cents: paidCents, share: paid, tint: color.chartTeal },
    { name: d.owed, cents: owedCents, share: 100 - paid, tint: color.chartAmber },
  ];
  return (
    <Card title={d.settled} text={d.settledText}>
      <View style={styles.track} aria-hidden>
        <MotionView
          initial={{ width: "0%" }}
          whileInView={{ width: `${(paidCents / total) * 100}%` }}
          viewport={{ once: true }}
          transition={{ duration: TIME.draw }}
          style={styles.bar}
        />
      </View>
      <View>
        {rows.map(({ name, cents, share, tint }) => (
          <View key={name} style={styles.row}>
            <View style={[styles.dot, { backgroundColor: tint }]} />
            <View style={styles.name}>
              <Text variant="strong">{name}</Text>
              <Text variant="small" tone="muted">
                {d.percent(share)}
              </Text>
            </View>
            <Text variant="strong" style={styles.amount}>
              {formatMoney(cents, "AWG", locale)}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 16,
    borderRadius: radius.pill,
    backgroundColor: color.chartAmber,
    overflow: "hidden",
  },
  bar: { height: "100%", backgroundColor: color.chartTeal },
  row: { minHeight: 54, flexDirection: "row", alignItems: "center", gap: space.md },
  dot: { width: 10, height: 10, borderRadius: radius.pill },
  name: { flex: 1, minWidth: 0 },
  amount: { fontVariant: ["tabular-nums"] },
});
