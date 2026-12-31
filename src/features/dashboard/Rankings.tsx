import { StyleSheet, View } from "@/ui/primitives";
import { formatMoney, formatQuantity } from "@shared/money";
import type { SalesSummary } from "@shared/receipt/sales";
import { useI18n } from "@/i18n";
import { BEAT, MotionView, TIME } from "@/ui/motion";
import { Text } from "@/ui/Text";
import { color, radius, space } from "@/ui/theme";
import { Card } from "./Card";
import type { Source } from "./useSales";

const PLACES = 5;

/** The first ones by amount, and what all the others add up to. */
function rank<Row extends { cents: number }>(rows: readonly Row[]) {
  const sorted = [...rows].sort((one, other) => other.cents - one.cents);
  const others = sorted.slice(PLACES);
  return {
    top: sorted.slice(0, PLACES),
    others: others.length,
    othersCents: others.reduce((sum, { cents }) => sum + cents, 0),
  };
}

export function TopProducts({ products }: { products: SalesSummary["products"] }) {
  const { t, locale } = useI18n();
  const d = t.dashboard;
  const money = (cents: number) => formatMoney(cents, "AWG", locale);
  // Credit notes may take off all of a product.
  const { top, others, othersCents } = rank(products.filter(({ cents }) => cents > 0));
  const largest = Math.max(1, top[0]?.cents ?? 0);
  return (
    <Card title={d.products} text={d.productsText}>
      <View role="list" aria-label={d.products} style={styles.products}>
        {top.map(({ key, name, cents, quantityMilli }, index) => (
          <View key={key} role="listitem" style={styles.product}>
            <View style={styles.row}>
              <Text variant="strong" lines={1} style={styles.name}>
                {name}
              </Text>
              <Text variant="strong" style={styles.amount}>
                {money(cents)}
              </Text>
            </View>
            <View style={styles.row}>
              <View style={styles.track}>
                <MotionView
                  initial={{ width: "0%" }}
                  whileInView={{ width: `${(cents / largest) * 100}%` }}
                  viewport={{ once: true }}
                  transition={{ duration: TIME.draw, delay: index * BEAT }}
                  style={styles.bar}
                />
              </View>
              <Text variant="small" tone="muted" style={styles.quantity} align="right">
                {d.units(formatQuantity(quantityMilli, locale))}
              </Text>
            </View>
          </View>
        ))}
      </View>
      {others > 0 ? (
        <Text variant="small" tone="muted">
          {d.otherProducts(others, money(othersCents))}
        </Text>
      ) : null}
    </Card>
  );
}

function initials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  const picked = words.length > 1 ? [words[0]!, words.at(-1)!] : words;
  return picked.map((word) => [...word][0]!.toUpperCase()).join("");
}

export function TopCustomers({
  customers,
  totalCents,
  source,
}: {
  customers: SalesSummary["customers"];
  totalCents: number;
  source: Source;
}) {
  const { t, locale } = useI18n();
  const d = t.dashboard;
  const { top } = rank(customers);
  const named = customers.reduce((sum, { cents }) => sum + cents, 0);
  const unnamed = Math.round(((totalCents - named) / totalCents) * 100);
  return (
    <Card title={d.customers} text={d.customersText[source]}>
      {top.length > 0 ? (
        <View role="list" aria-label={d.customers}>
          {top.map(({ key, name, cents, count }) => (
            <View key={key} role="listitem" style={styles.customer}>
              <View style={styles.face} aria-hidden>
                <Text variant="label" tone="onDark">
                  {initials(name)}
                </Text>
              </View>
              <View style={styles.name}>
                <Text variant="strong" lines={1}>
                  {name}
                </Text>
                <Text variant="small" tone="muted">
                  {d.sales[source](count)}
                </Text>
              </View>
              <Text variant="strong" style={styles.amount}>
                {formatMoney(cents, "AWG", locale)}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <Text>{d.noCustomers}</Text>
      )}
      {top.length > 0 && unnamed > 0 ? (
        <Text variant="small" tone="muted">
          {d.unnamed(d.percent(unnamed))}
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  products: { gap: space.lg },
  product: { gap: 2 },
  row: { flexDirection: "row", alignItems: "center", gap: space.md },
  name: { flex: 1, minWidth: 0 },
  amount: { fontVariant: ["tabular-nums"] },
  track: { flex: 1, height: 8, borderRadius: radius.pill, backgroundColor: color.canvas },
  bar: { height: 8, minWidth: 8, borderRadius: radius.pill, backgroundColor: color.chartBlue },
  quantity: { minWidth: 72 },
  customer: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 58 },
  face: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.nightRaised,
  },
});
