import { StyleSheet, View } from "@/ui/primitives";
import { formatMoney } from "@shared/money";
import type { SalesSummary } from "@shared/receipt/sales";
import { useI18n } from "@/i18n";
import { fade } from "@/ui/motion";
import { Text } from "@/ui/Text";
import { color, font, space } from "@/ui/theme";
import { Card } from "./Card";
import { useScrub } from "./useScrub";

const HOURS = 2;
/** Fewer columns would look like a table that is missing something. */
const LEAST = 6;
const NAMES = 38;
const CELL = 26;
const clock = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

/** Every day of the week against the hours that had any sale. */
export function BusyHours({ hours }: { hours: SalesSummary["hours"] }) {
  const { t, locale } = useI18n();
  const d = t.dashboard;
  const blocks = hours.map(({ hour }) => Math.floor((hour % 24) / HOURS));
  const latest = Math.max(...blocks);
  const first = Math.max(0, Math.min(...blocks, 24 / HOURS - LEAST));
  const columns = Math.max(LEAST, latest - first + 1);
  const cells = Array.from({ length: 7 * columns }, (_, index) => {
    const weekday = Math.floor(index / columns);
    const start = (first + (index % columns)) * HOURS;
    const inside = hours.filter(({ hour }) => {
      const since = hour - weekday * 24 - start;
      return since >= 0 && since < HOURS;
    });
    return {
      weekday,
      start,
      cents: inside.reduce((sum, { cents }) => sum + cents, 0),
      count: inside.reduce((sum, { count }) => sum + count, 0),
    };
  });
  const amounts = cells.map(({ cents }) => cents);
  const largest = Math.max(...amounts);
  const nameOf = (index: number) => {
    const { weekday, start } = cells[index]!;
    return `${d.weekdays[weekday]}, ${clock(start)}–${clock(start + HOURS)}`;
  };
  const valueOf = (index: number) => {
    const { cents, count } = cells[index]!;
    return `${formatMoney(cents, "AWG", locale)} · ${d.sales.receipts(count)}`;
  };
  const { shown, active, props } = useScrub({
    label: d.hours,
    count: cells.length,
    rest: amounts.indexOf(largest),
    row: columns,
    indexAt: (x, y) => {
      const column = Math.floor(x * columns);
      const row = Math.floor(y * 7);
      return column >= 0 && column < columns && row >= 0 && row < 7 ? row * columns + column : null;
    },
    describe: (index) => `${nameOf(index)}: ${valueOf(index)}`,
  });
  const tint = (cents: number) =>
    cents === 0
      ? color.canvas
      : color.chartRamp[Math.ceil((cents / largest) * color.chartRamp.length) - 1];
  return (
    <Card title={d.hours} text={d.hoursText}>
      <View aria-hidden>
        <Text variant="small" tone="muted">
          {active === null ? d.bestTime : d.thisTime}
        </Text>
        <Text variant="strong">{nameOf(shown)}</Text>
        <Text variant="small">{valueOf(shown)}</Text>
      </View>
      <View>
        <View style={styles.table}>
          <View style={styles.names} aria-hidden>
            {d.weekdays.map((name) => (
              <Text key={name} style={[styles.small, styles.name]}>
                {name}
              </Text>
            ))}
          </View>
          <View {...props} style={styles.grid}>
            {Array.from({ length: 7 }, (_, row) => (
              <View key={row} style={styles.row}>
                {cells.slice(row * columns, (row + 1) * columns).map(({ start, cents }, column) => (
                  <View key={start} style={styles.slot}>
                    <View
                      style={[
                        styles.cell,
                        { backgroundColor: tint(cents) },
                        row * columns + column === shown && styles.cellShown,
                      ]}
                    />
                  </View>
                ))}
              </View>
            ))}
          </View>
        </View>
        <View style={styles.clock} aria-hidden>
          {cells.slice(0, columns).map(({ start }) => (
            <Text key={start} align="center" style={[styles.small, styles.hour]}>
              {String(start).padStart(2, "0")}
            </Text>
          ))}
        </View>
      </View>
      <View style={styles.scale} aria-hidden>
        <Text style={styles.small}>{d.less}</Text>
        {[color.canvas, ...color.chartRamp].map((step) => (
          <View key={step} style={[styles.step, { backgroundColor: step }]} />
        ))}
        <Text style={styles.small}>{d.more}</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  table: { flexDirection: "row" },
  names: { width: NAMES },
  small: { fontFamily: font.regular, fontSize: 12, lineHeight: 16, color: color.muted },
  name: { height: CELL, lineHeight: CELL },
  grid: { flex: 1, touchAction: "pan-y", cursor: "crosshair" } as object,
  row: { flexDirection: "row", height: CELL },
  slot: { flex: 1, padding: 1.5 },
  cell: { flex: 1, borderRadius: 7, ...fade },
  cellShown: { boxShadow: `0 0 0 2px ${color.surface}, 0 0 0 3.5px ${color.ink}` },
  clock: { flexDirection: "row", paddingLeft: NAMES, paddingTop: space.xs },
  hour: { flex: 1 },
  scale: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 3 },
  step: { width: 16, height: 10, borderRadius: 3 },
});
