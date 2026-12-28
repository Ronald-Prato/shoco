import { useState } from "react";
import { Pressable, StyleSheet, View } from "@/ui/primitives";
import { formatMonth } from "@shared/dates";
import { formatMoney } from "@shared/money";
import { useI18n } from "@/i18n";
import { BEAT, fade, MotionView } from "@/ui/motion";
import { Text } from "@/ui/Text";
import { color, radius, space } from "@/ui/theme";

const HEIGHT = 132;

/**
 * One series, so one colour and no legend. The line above says how much the latest
 * month was, or the one under the pointer, the focus or the last tap.
 */
export function CollectedChart({
  months,
}: {
  months: readonly { month: string; collectedCents: number }[];
}) {
  const { locale } = useI18n();
  const last = months.length - 1;
  const [active, setActive] = useState<number | null>(null);
  const shown = active ?? last;
  const amounts = months.map((entry) => entry.collectedCents);
  const highest = Math.max(1, ...amounts);
  // In a month with more refunds than payments, the bar goes below the line.
  const lowest = Math.min(0, ...amounts);
  const scale = HEIGHT / (highest - lowest);
  const zero = -lowest * scale;
  const chosen = months[shown];
  return (
    <View style={styles.chart}>
      {/* Every bar says its own to a screen reader. */}
      {chosen ? (
        <View style={styles.value} aria-hidden>
          <Text variant="heading">{formatMoney(chosen.collectedCents, "AWG", locale)}</Text>
          <Text variant="small" tone="muted">
            {formatMonth(chosen.month, locale)}
          </Text>
        </View>
      ) : null}
      <View style={styles.bars}>
        {months.map(({ month, collectedCents }, index) => {
          const value = formatMoney(collectedCents, "AWG", locale);
          const height = Math.abs(collectedCents) * scale;
          const below = collectedCents < 0;
          return (
            <Pressable
              key={month}
              aria-label={`${formatMonth(month, locale)}: ${value}`}
              onHoverIn={() => setActive(index)}
              onHoverOut={() => setActive(null)}
              onFocus={() => setActive(index)}
              onBlur={() => setActive(null)}
              onPress={() => setActive(index)}
              style={styles.slot}
            >
              <View style={styles.plot}>
                <MotionView
                  initial={{ scaleY: 0, originY: below ? 0 : 1 }}
                  animate={{ scaleY: 1 }}
                  transition={{ delay: index * BEAT }}
                  style={[
                    styles.bar,
                    below ? styles.barBelow : styles.barAbove,
                    {
                      height,
                      bottom: below ? zero - height : zero,
                      opacity: active === null || index === active ? 1 : 0.45,
                    },
                  ]}
                />
                <View style={[styles.zero, { bottom: zero }]} />
              </View>
              <Text variant="small" tone={index === shown ? "ink" : "muted"} align="center">
                {formatMonth(month, locale, false)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { gap: space.lg },
  bars: { flexDirection: "row" },
  slot: { flex: 1, gap: space.sm, minWidth: 0 },
  plot: { height: HEIGHT, alignItems: "center" },
  bar: { position: "absolute", width: "46%", maxWidth: 40, backgroundColor: color.accent, ...fade },
  barAbove: { borderTopLeftRadius: radius.sm - 2, borderTopRightRadius: radius.sm - 2 },
  barBelow: { borderBottomLeftRadius: radius.sm - 2, borderBottomRightRadius: radius.sm - 2 },
  zero: { position: "absolute", left: 0, right: 0, height: 1, backgroundColor: color.lineStrong },
  value: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: space.sm },
});
