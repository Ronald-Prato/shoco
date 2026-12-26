import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, Line, LinearGradient, Stop } from "react-native-svg";
import { formatMoney } from "@shared/money";
import { useI18n } from "@/i18n";
import { motion, MotionView, TIME } from "@/ui/motion";
import { Text } from "@/ui/Text";
import { color, font, radius, space } from "@/ui/theme";
import { curve, type Point, shortAmount, ticksUpTo } from "./plot";
import { useScrub } from "./useScrub";

const AXIS = 44;
const EDGE = 14;
/** Room for the reading above the highest point. */
const TOP = 74;
const PILL = 164;

type TrendPoint = {
  /** Under the chart. */
  short: string;
  /** In the reading. */
  long: string;
  cents: number;
  before: number;
};

const DRAWN = {
  initial: { pathLength: 0 },
  animate: { pathLength: 1 },
  transition: { duration: TIME.draw },
};
/** Once the lines are nearly there. */
const AFTER = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  transition: { delay: TIME.draw * 0.6 },
};

/** What was sold over time, on top of the period before. The best moment reads itself. */
export function TrendChart({
  points,
  height,
  labelWidth,
}: {
  points: readonly TrendPoint[];
  height: number;
  /** What a label under the chart takes. Those that do not fit are left out. */
  labelWidth: number;
}) {
  const { t, locale } = useI18n();
  const d = t.dashboard;
  const [width, setWidth] = useState(0);
  const last = points.length - 1;
  const amounts = points.map(({ cents }) => cents);
  const largest = Math.max(...amounts, ...points.map(({ before }) => before));
  const ticks = ticksUpTo(largest);
  const top = ticks.at(-1) || 1;
  const inner = Math.max(0, width - AXIS - EDGE);
  const xAt = (index: number) => AXIS + (inner * index) / last;
  const yAt = (cents: number) => TOP + (height - TOP) * (1 - cents / top);
  const money = (cents: number) => formatMoney(cents, "AWG", locale);
  const { shown, active, props } = useScrub({
    label: d.trend,
    count: points.length,
    rest: amounts.indexOf(Math.max(...amounts)),
    indexAt: (x) =>
      inner > 0
        ? Math.min(last, Math.max(0, Math.round(((x * width - AXIS) / inner) * last)))
        : null,
    describe: (index) => {
      const { long, cents, before } = points[index]!;
      return `${long}: ${money(cents)}. ${d.beforeWas(money(before))}`;
    },
  });
  const line = (pick: (point: TrendPoint) => number) =>
    curve(points.map((point, index): Point => ({ x: xAt(index), y: yAt(pick(point)) })));
  const now = line(({ cents }) => cents);
  const chosen = points[shown]!;
  const x = xAt(shown);
  const y = yAt(chosen.cents);
  const every = Math.max(1, Math.ceil((points.length * labelWidth) / Math.max(1, inner)));
  // Another period is another drawing. A sale that comes in only moves the line.
  const drawing = `${points.length} ${points[0]!.long}`;
  const reading = largest > 0 || active !== null;
  return (
    <View style={styles.chart}>
      <View
        {...props}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        style={[styles.plot, { height: height + 28 }]}
      >
        {width > 0 ? (
          <>
            <Svg width={width} height={height + 8} aria-hidden>
              <Defs>
                <LinearGradient id="sold" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={color.sun} stopOpacity={0.26} />
                  <Stop offset="1" stopColor={color.sun} stopOpacity={0} />
                </LinearGradient>
              </Defs>
              {ticks.map((tick) => (
                <Line
                  key={tick}
                  x1={AXIS}
                  x2={width}
                  y1={yAt(tick)}
                  y2={yAt(tick)}
                  stroke={color.glassLine}
                />
              ))}
              <motion.path
                key={`before ${drawing}`}
                {...DRAWN}
                d={line(({ before }) => before)}
                fill="none"
                stroke={color.nightFaint}
                strokeWidth={1.5}
                strokeLinecap="round"
              />
              <motion.path
                key={`area ${drawing}`}
                {...AFTER}
                d={`${now}V${yAt(0)}H${xAt(0)}Z`}
                fill="url(#sold)"
              />
              <motion.path
                key={`now ${drawing}`}
                {...DRAWN}
                d={now}
                fill="none"
                stroke={color.sun}
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {reading ? (
                <motion.g key={`mark ${drawing}`} {...AFTER}>
                  <Line x1={x} x2={x} y1={TOP - 12} y2={yAt(0)} stroke={color.nightMuted} />
                  <Circle
                    cx={x}
                    cy={y}
                    r={6}
                    fill={color.sun}
                    stroke={color.night}
                    strokeWidth={2.5}
                  />
                </motion.g>
              ) : null}
            </Svg>
            {ticks.map((tick) => (
              <Text key={tick} style={[styles.tick, { top: yAt(tick) - 8 }]}>
                {shortAmount(tick, top, locale)}
              </Text>
            ))}
            {points.map(({ short, long }, index) =>
              (last - index) % every === 0 ? (
                <Text
                  key={long}
                  align="center"
                  lines={1}
                  style={[
                    styles.label,
                    { left: Math.min(xAt(index) - 30, width - 52) },
                    index === shown && reading && styles.labelShown,
                  ]}
                >
                  {short}
                </Text>
              ) : null,
            )}
            {reading ? (
              <MotionView
                key={`reading ${drawing}`}
                {...AFTER}
                aria-hidden
                style={[styles.pill, { left: Math.min(Math.max(0, x - PILL / 2), width - PILL) }]}
              >
                <Text variant="strong" tone="onDark" align="center" lines={1}>
                  {money(chosen.cents)}
                </Text>
                <Text align="center" lines={1} style={styles.when}>
                  {chosen.long}
                </Text>
                <Text align="center" lines={1} style={styles.when}>
                  {d.beforeWas(money(chosen.before))}
                </Text>
              </MotionView>
            ) : null}
          </>
        ) : null}
      </View>
      <View style={styles.legend}>
        <Key tint={color.sun}>{d.thisPeriod}</Key>
        <Key tint={color.nightFaint}>{d.periodBefore}</Key>
      </View>
    </View>
  );
}

function Key({ tint, children }: { tint: string; children: string }) {
  return (
    <View style={styles.key}>
      <View style={[styles.stroke, { backgroundColor: tint }]} />
      <Text variant="small" style={styles.keyText}>
        {children}
      </Text>
    </View>
  );
}

const small = { fontFamily: font.regular, fontSize: 11.5, lineHeight: 16 } as const;
const styles = StyleSheet.create({
  chart: { gap: space.sm },
  // A finger that goes sideways reads the chart, and up or down still moves the page.
  plot: { touchAction: "pan-y", cursor: "crosshair", userSelect: "none" } as object,
  tick: {
    ...small,
    position: "absolute",
    left: 0,
    width: AXIS - 10,
    color: color.nightMuted,
    fontVariant: ["tabular-nums"],
  },
  label: { ...small, position: "absolute", bottom: 0, width: 60, color: color.nightMuted },
  labelShown: { color: color.onDark, fontFamily: font.bold },
  pill: {
    position: "absolute",
    top: 0,
    width: PILL,
    paddingVertical: 5,
    paddingHorizontal: space.sm,
    borderRadius: radius.md + 2,
    borderWidth: 1,
    borderColor: color.glassLine,
    backgroundColor: color.nightRaised,
    boxShadow: "0 8px 20px rgba(4, 16, 32, 0.35)",
  },
  when: { ...small, color: color.nightMuted },
  legend: { flexDirection: "row", flexWrap: "wrap", columnGap: space.lg, paddingLeft: AXIS },
  key: { flexDirection: "row", alignItems: "center", gap: space.sm },
  stroke: { width: 16, height: 3, borderRadius: radius.pill },
  keyText: { color: color.nightMuted },
});
