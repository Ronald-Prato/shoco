import { useQuery } from "convex/react";
import { type ReactNode, useId, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "@/ui/primitives";
import { api } from "@convex/_generated/api";
import { formatDay, formatMonth, monthOf } from "@shared/dates";
import { formatMoney, formatQuantity, QUANTITY_SCALE } from "@shared/money";
import { type Period, PERIODS, soldIn, weekdayOf } from "@shared/receipt/sales";
import { useCompany } from "@/features/company/CompanyContext";
import { useI18n } from "@/i18n";
import { useToday, useWide } from "@/lib/hooks";
import { Button, type WebState } from "@/ui/Button";
import { radio, RadioGroup } from "@/ui/Choice";
import { Headline } from "@/ui/Headline";
import { Icon } from "@/ui/Icon";
import { PageTitle } from "@/ui/Page";
import { useMenuRoom } from "@/ui/menuRoom";
import { fade, press, Rise, Thumb } from "@/ui/motion";
import { Text } from "@/ui/Text";
import { NightStatusBar } from "@/ui/ThemeProvider";
import { color, CONTROL_HEIGHT, radius, SAFE_TOP, space, TAB_BAR } from "@/ui/theme";
import { BusyHours } from "./BusyHours";
import { HistoryDialog } from "./HistoryDialog";
import { MethodDial } from "./MethodDial";
import { TopCustomers, TopProducts } from "./Rankings";
import { TrendChart } from "./TrendChart";
import { type Sales, useSales } from "./useSales";
import { Wave } from "./Wave";

const LABEL_WIDTH: Record<Period, number> = { week: 34, month: 52, year: 30 };

/** How the business is doing, from the receipts it has made. */
export function DashboardScreen() {
  const { t } = useI18n();
  const d = t.dashboard;
  const { issuer } = useCompany();
  const wide = useWide();
  const room = useMenuRoom();
  const today = useToday();
  const [period, setPeriod] = useState<Period>("month");
  const periods = useId();
  const [exporting, setExporting] = useState(false);
  const { sales, stale } = useSales(period, today);
  const latest = useQuery(api.receipts.list, { paginationOpts: { numItems: 1, cursor: null } });
  const none = latest?.page.length === 0;
  const sold = sales && sales.now.days.length > 0 ? sales.now : null;
  const frame = [styles.frame, wide ? styles.frameWide : styles.frameNarrow];
  return (
    <View style={styles.screen}>
      <NightStatusBar />
      <ScrollView
        {...room}
        style={[styles.page, !wide && styles.pageNarrow]}
        contentContainerStyle={[styles.pageContent, !wide && styles.pageContentNarrow]}
      >
        <PageTitle>{d.title}</PageTitle>
        <View role="main">
          <View style={styles.night}>
            <View style={[frame, styles.top]}>
              <Rise style={styles.header}>
                <View style={styles.heading}>
                  <Text style={styles.quiet} lines={1}>
                    {issuer.tradeName ?? issuer.legalName}
                  </Text>
                  <Text variant="title" level={1} tone="onDark">
                    {d.title}
                  </Text>
                </View>
                {latest && !none ? (
                  <Pressable
                    {...press()}
                    role="button"
                    onPress={() => setExporting(true)}
                    style={styles.download}
                  >
                    {(state: WebState) => (
                      <>
                        <View style={[styles.hover, state.hovered && styles.hovered]} />
                        <Icon name="download" tint={color.onDark} />
                        <Text variant="label" tone="onDark">
                          {t.history.open}
                        </Text>
                      </>
                    )}
                  </Pressable>
                ) : null}
              </Rise>
              {none ? (
                <Rise order={1} style={styles.empty}>
                  <Text variant="heading" tone="onDark" align="center" level={2}>
                    {d.emptyTitle}
                  </Text>
                  <Text align="center" style={[styles.quiet, styles.emptyText]}>
                    {d.emptyText}
                  </Text>
                  <Button
                    kind="brand"
                    icon="receipt"
                    label={t.nav.newReceipt}
                    href="/receipts/new"
                  />
                </Rise>
              ) : sales && latest ? (
                <>
                  <RadioGroup label={d.period} style={styles.periods}>
                    {PERIODS.map((value) => (
                      <Pressable
                        key={value}
                        {...radio(value === period)}
                        onPress={() => setPeriod(value)}
                        style={styles.period}
                      >
                        {value === period ? (
                          <Thumb group={periods} at={value} style={styles.periodThumb} />
                        ) : null}
                        <Text
                          variant="label"
                          style={[
                            fade,
                            { color: value === period ? color.night : color.nightMuted },
                          ]}
                        >
                          {d.periods[value]}
                        </Text>
                      </Pressable>
                    ))}
                  </RadioGroup>
                  <Rise order={1}>
                    <View style={[styles.overview, stale && styles.stale]} aria-busy={stale}>
                      <Overview sales={sales} />
                    </View>
                  </Rise>
                </>
              ) : (
                <View style={styles.loading} role="status" aria-label={t.common.loading}>
                  <ActivityIndicator color={color.onDark} />
                </View>
              )}
            </View>
            <Wave />
          </View>
          {sales && latest && !none ? (
            <View style={[frame, styles.sheet, stale && styles.stale]}>
              {sold ? (
                <>
                  <MethodDial methods={sold.methods} />
                  <BusyHours hours={sold.hours} />
                  <TopProducts products={sold.products} />
                  <TopCustomers
                    customers={sold.customers}
                    totalCents={sold.days.reduce((sum, { cents }) => sum + cents, 0)}
                  />
                </>
              ) : (
                <Text tone="muted" align="center" style={styles.nothing}>
                  {d.nothing}
                </Text>
              )}
            </View>
          ) : null}
        </View>
        {exporting ? <HistoryDialog onClose={() => setExporting(false)} /> : null}
      </ScrollView>
    </View>
  );
}

function Overview({ sales }: { sales: Sales }) {
  const { t, locale } = useI18n();
  const d = t.dashboard;
  const wide = useWide();
  const { period, spans, now, before } = sales;
  const money = (cents: number) => formatMoney(cents, "AWG", locale);
  const dayName = (day: string) => `${d.weekdays[weekdayOf(day)]} ${formatDay(day, locale)}`;
  const points = spans.now.map((span, index) => {
    const year = period === "year";
    const month = monthOf(span.from);
    return {
      short: year
        ? formatMonth(month, locale, false)
        : period === "week"
          ? d.weekdays[weekdayOf(span.from)]!
          : formatDay(span.from, locale),
      long: year ? formatMonth(month, locale) : dayName(span.from),
      cents: soldIn(now, span).cents,
      before: soldIn(before, spans.before[index]!).cents,
    };
  });
  const whole = (list: typeof spans.now) => ({ from: list[0]!.from, to: list.at(-1)!.to });
  const total = soldIn(now, whole(spans.now));
  const earlier = soldIn(before, whole(spans.before));
  const average = ({ cents, count }: typeof total) => (count > 0 ? Math.round(cents / count) : 0);
  const best = [...now.days].sort((one, other) => other.cents - one.cents)[0];
  const notes = [
    now.voided > 0 ? d.voided(now.voided) : "",
    now.dollars || before.dollars ? d.dollars : "",
  ].filter(Boolean);
  return (
    <>
      <View>
        <Text style={styles.quiet}>{d.sold}</Text>
        <Headline tone="onDark">{money(total.cents)}</Headline>
        <View style={styles.comparison}>
          <Change now={total.cents} before={earlier.cents} />
          <Text variant="small" style={styles.quiet}>
            {earlier.cents > 0 ? d.versus[period] : d.nothingBefore[period]}
          </Text>
        </View>
      </View>
      <TrendChart points={points} height={wide ? 300 : 230} labelWidth={LABEL_WIDTH[period]} />
      <View style={styles.tiles}>
        <Tile label={d.count} change={<Change now={total.count} before={earlier.count} />}>
          {formatQuantity(total.count * QUANTITY_SCALE, locale)}
        </Tile>
        <Tile label={d.average} change={<Change now={average(total)} before={average(earlier)} />}>
          {money(average(total))}
        </Tile>
        <View style={[styles.tile, styles.best]}>
          <View style={styles.bestDay}>
            <Text variant="small" style={styles.quiet}>
              {d.bestDay}
            </Text>
            <Text variant="strong" tone="onDark" lines={1}>
              {best ? dayName(best.day) : "–"}
            </Text>
          </View>
          <View style={styles.divider} />
          <Text variant="heading" tone="onDark">
            {money(best?.cents ?? 0)}
          </Text>
        </View>
      </View>
      {notes.length > 0 ? (
        <Text variant="small" style={styles.quiet}>
          {notes.join(" ")}
        </Text>
      ) : null}
    </>
  );
}

function Tile({ label, change, children }: { label: string; change: ReactNode; children: string }) {
  return (
    <View style={styles.tile}>
      <Text variant="small" style={styles.quiet} lines={1}>
        {label}
      </Text>
      <Headline variant="title" tone="onDark">
        {children}
      </Headline>
      {change}
    </View>
  );
}

/** Nothing to say if there was nothing before. */
function Change({ now, before }: { now: number; before: number }) {
  const { t } = useI18n();
  const d = t.dashboard;
  if (before <= 0) return null;
  const change = Math.round(((now - before) / before) * 100);
  const tint = change > 0 ? color.nightUp : change < 0 ? color.nightDown : color.nightMuted;
  const size = d.percent(Math.min(999, Math.abs(change)));
  const words = change > 0 ? d.up(size) : change < 0 ? d.down(size) : d.same;
  return (
    <View style={styles.change}>
      {change === 0 ? null : (
        <Icon name={change > 0 ? "arrow-up" : "arrow-down"} size={13} tint={tint} />
      )}
      <Text variant="label" style={{ color: tint }}>
        {words}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // The night goes on behind the bar of the phone.
  screen: { flex: 1, paddingTop: SAFE_TOP as never, backgroundColor: color.night },
  page: { flex: 1, backgroundColor: color.mist },
  pageNarrow: { scrollPaddingBottom: TAB_BAR.clearance } as object,
  pageContent: { flexGrow: 1 },
  pageContentNarrow: { paddingBottom: TAB_BAR.clearance as never },
  night: { backgroundColor: color.night, backgroundImage: color.nightSky } as object,
  frame: { width: "100%", maxWidth: 1080 + 2 * space.xxxl, alignSelf: "center" },
  frameWide: { paddingHorizontal: space.xxxl },
  frameNarrow: { paddingHorizontal: space.lg },
  top: { paddingTop: space.xl, paddingBottom: space.md, gap: space.xl },
  header: { flexDirection: "row", alignItems: "center", gap: space.lg },
  heading: { flex: 1, minWidth: 0 },
  quiet: { color: color.nightMuted },
  download: {
    minHeight: CONTROL_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.glassLine,
    backgroundColor: color.glass,
    overflow: "hidden",
  },
  hover: { position: "absolute", inset: 0, backgroundColor: color.glass, opacity: 0, ...fade },
  hovered: { opacity: 1 },
  periods: {
    flexDirection: "row",
    alignSelf: "flex-start",
    padding: 4,
    gap: 2,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.glassLine,
    backgroundColor: color.glass,
  },
  period: {
    minHeight: 38,
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
  },
  periodThumb: {
    position: "absolute",
    inset: 0,
    borderRadius: radius.pill,
    backgroundColor: color.onDark,
  },
  overview: { gap: space.lg, ...fade },
  stale: { opacity: 0.55 },
  comparison: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: space.sm },
  change: { flexDirection: "row", alignItems: "center", gap: 2 },
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: space.md },
  tile: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 140,
    minWidth: 0,
    gap: 2,
    padding: space.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: color.glassLine,
    backgroundColor: color.glass,
    boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.10)",
  },
  best: { flexBasis: 300, flexDirection: "row", alignItems: "center", gap: space.lg },
  bestDay: { flex: 1, minWidth: 0 },
  divider: { width: 1, height: 32, backgroundColor: color.glassLine },
  sheet: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "stretch",
    gap: space.xl - 4,
    paddingTop: space.md,
    paddingBottom: space.xxxl,
    ...fade,
  },
  nothing: { flex: 1, paddingVertical: space.xxl },
  loading: { minHeight: 420, alignItems: "center", justifyContent: "center" },
  empty: { alignItems: "center", gap: space.lg, paddingVertical: 72 },
  emptyText: { maxWidth: 400 },
});
