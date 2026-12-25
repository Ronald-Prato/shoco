import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { formatMonth } from "@shared/dates";
import { formatMoney } from "@shared/money";
import { useI18n } from "@/i18n";
import { Text } from "@/ui/Text";
import { color, radius, space } from "@/ui/theme";

const HEIGHT = 132;

/**
 * One series, so one colour and no legend. The latest month is labelled and
 * the others show their value on hover, focus or tap.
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
  const highest = Math.max(1, ...months.map((entry) => entry.collectedCents));
  return (
    <View style={styles.chart}>
      {months.map(({ month, collectedCents }, index) => {
        const value = formatMoney(collectedCents, "AWG", locale);
        const height = Math.max(0, (collectedCents / highest) * HEIGHT);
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
              {index === shown ? (
                <View
                  pointerEvents="none"
                  style={[
                    styles.value,
                    { bottom: height + 6 },
                    index === 0 && styles.valueFirst,
                    index === last && styles.valueLast,
                  ]}
                >
                  <Text variant="label" lines={1}>
                    {value}
                  </Text>
                </View>
              ) : null}
              <View
                style={[
                  styles.bar,
                  { height, opacity: active === null || index === active ? 1 : 0.45 },
                ]}
              />
            </View>
            <Text variant="small" tone={index === shown ? "ink" : "muted"} align="center">
              {formatMonth(month, locale, false)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { flexDirection: "row" },
  slot: { flex: 1, gap: space.sm, minWidth: 0 },
  plot: {
    height: HEIGHT + 28,
    justifyContent: "flex-end",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: color.lineStrong,
  },
  bar: {
    width: "46%",
    maxWidth: 40,
    borderTopLeftRadius: radius.sm - 2,
    borderTopRightRadius: radius.sm - 2,
    backgroundColor: color.sea,
  },
  value: { position: "absolute", width: 140, alignItems: "center" },
  valueFirst: { left: 0, alignItems: "flex-start" },
  valueLast: { right: 0, alignItems: "flex-end" },
});
