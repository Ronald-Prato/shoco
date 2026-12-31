import { useState } from "react";
import { Pressable, StyleSheet, View } from "@/ui/primitives";
import Svg, { Circle } from "@/ui/svg";
import type { PaymentMethod } from "@shared/invoice/model";
import { formatMoney } from "@shared/money";
import type { SalesSummary } from "@shared/receipt/sales";
import { useI18n } from "@/i18n";
import { BEAT, fade, motion, TIME } from "@/ui/motion";
import { Text } from "@/ui/Text";
import { color, font, radius, space } from "@/ui/theme";
import { Card } from "./Card";
import { arc } from "./plot";
import type { Source } from "./useSales";

const METHODS: readonly PaymentMethod[] = ["cash", "card", "bank", "other"];

/** Each method keeps its colour, whatever its place. */
const TINTS: Record<PaymentMethod, string> = {
  cash: color.chartTeal,
  card: color.chartBlue,
  bank: color.chartAmber,
  other: color.chartGray,
};

const SIZE = 196;
const RING = 84;
const STROKE = 16;
/** Of a turn: what the round end of a stroke adds, and the air between two of them. */
const CAP = STROKE / 2 / (2 * Math.PI * RING);
const GAP = 3 / (2 * Math.PI * RING);

/** With more refunds than payments, there is no part to draw. */
export const isPaid = ({ cents }: { cents: number }) => cents > 0;

/** How customers paid. The largest part is in the middle, or the one that is pointed at. */
export function MethodDial({
  methods,
  source,
}: {
  methods: SalesSummary["methods"];
  source: Source;
}) {
  const { t, locale } = useI18n();
  const d = t.dashboard;
  const [chosen, setChosen] = useState<PaymentMethod | null>(null);
  const paid = methods.filter(isPaid);
  const total = paid.reduce((sum, { cents }) => sum + cents, 0);
  const parts = METHODS.flatMap((method) => paid.filter((row) => row.method === method));
  const largest = [...parts].sort((one, other) => other.cents - one.cents)[0];
  const shown = parts.find(({ method }) => method === chosen) ?? largest;
  if (!shown) return null;
  const counted = source === "receipts" ? d.sales.receipts : d.payments;
  const share = (cents: number) => d.percent(Math.round((cents / total) * 100));
  const ring = parts.map((part, index) => {
    const from = parts.slice(0, index).reduce((sum, { cents }) => sum + cents, 0) / total;
    const to = from + part.cents / total;
    // A part too small for round ends has straight ones, so it does not look any larger.
    const round = parts.length > 1 && to - from > 2 * CAP + GAP;
    const inset = parts.length === 1 ? 0 : GAP / 2 + (round ? CAP : 0);
    const end = Math.max(from + inset + 0.001, to - inset);
    return { method: part.method, round, path: arc(SIZE / 2, RING, from + inset, end) };
  });
  return (
    <Card title={d.methods} text={d.methodsText[source]}>
      <View style={styles.body}>
        <View style={styles.dial} aria-hidden>
          <Svg width={SIZE} height={SIZE}>
            <Circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RING}
              fill="none"
              stroke={color.canvas}
              strokeWidth={STROKE}
            />
            {ring.map(({ method, round, path }, index) => (
              <motion.path
                key={method}
                d={path}
                // The round end of a stroke would show before the stroke does.
                initial={{ pathLength: 0, strokeOpacity: 0 }}
                whileInView={{ pathLength: 1, strokeOpacity: 1 }}
                viewport={{ once: true }}
                transition={{
                  duration: TIME.draw,
                  delay: index * 2 * BEAT,
                  strokeOpacity: { duration: 0.01, delay: index * 2 * BEAT },
                }}
                fill="none"
                stroke={TINTS[method]}
                strokeWidth={STROKE}
                strokeLinecap={round ? "round" : "butt"}
                style={{ ...fade, opacity: chosen === null || method === chosen ? 1 : 0.35 }}
              />
            ))}
          </Svg>
          <View style={styles.middle}>
            <Text style={styles.share}>{share(shown.cents)}</Text>
            <Text variant="small" tone="muted">
              {t.receipts.methods[shown.method]}
            </Text>
          </View>
        </View>
        <View style={styles.legend}>
          {parts.map(({ method, cents, count }) => (
            <Pressable
              key={method}
              onHoverIn={() => setChosen(method)}
              onHoverOut={() => setChosen(null)}
              onFocus={() => setChosen(method)}
              onBlur={() => setChosen(null)}
              onPress={() => setChosen(method)}
              style={[styles.row, method === chosen && styles.rowShown]}
            >
              <View style={[styles.dot, { backgroundColor: TINTS[method] }]} />
              <View style={styles.name}>
                <Text variant="strong">{t.receipts.methods[method]}</Text>
                <Text variant="small" tone="muted">
                  {`${share(cents)} · ${counted(count)}`}
                </Text>
              </View>
              <Text variant="strong" style={styles.amount}>
                {formatMoney(cents, "AWG", locale)}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  body: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: space.lg,
  },
  dial: { width: SIZE, height: SIZE },
  middle: {
    position: "absolute",
    top: 34,
    left: 34,
    width: SIZE - 68,
    height: SIZE - 68,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.surface,
    boxShadow: `inset 0 1px 0 ${color.cardShine}, 0 8px 20px rgba(16, 42, 74, 0.16)`,
  },
  share: { fontFamily: font.bold, fontSize: 32, lineHeight: 38, letterSpacing: -0.6 },
  // Phones take the basis of the only one that stretches for zero, so without the minimum it
  // never goes below the dial there.
  legend: { flexGrow: 1, flexShrink: 1, flexBasis: 290, minWidth: 240 },
  row: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.sm,
    borderRadius: radius.md,
    ...fade,
  },
  rowShown: { backgroundColor: color.tint },
  dot: { width: 10, height: 10, borderRadius: radius.pill },
  name: { flex: 1, minWidth: 0 },
  amount: { fontVariant: ["tabular-nums"] },
});
