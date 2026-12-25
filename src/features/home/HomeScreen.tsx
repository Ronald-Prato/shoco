import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { StyleSheet, View } from "react-native";
import { api } from "@convex/_generated/api";
import { formatDate, formatMonth } from "@shared/dates";
import { formatMoney } from "@shared/money";
import { useCompany } from "@/features/company/CompanyContext";
import { SamplePreview } from "@/features/company/SamplePreview";
import { InvoiceList } from "@/features/invoices/InvoiceList";
import { useI18n } from "@/i18n";
import { useToday, useWide } from "@/lib/hooks";
import { Button } from "@/ui/Button";
import { Loading } from "@/ui/Feedback";
import { Icon } from "@/ui/Icon";
import { List, ListRow } from "@/ui/List";
import { Page } from "@/ui/Page";
import { Text } from "@/ui/Text";
import { TextLink } from "@/ui/TextLink";
import { color, radius, space } from "@/ui/theme";

import { CollectedChart } from "./CollectedChart";

type Overview = FunctionReturnType<typeof api.reports.overview>;

export function HomeScreen() {
  const { t } = useI18n();
  const today = useToday();
  const { issuer } = useCompany();
  const overview = useQuery(api.reports.overview, { today });
  const recent = useQuery(api.invoices.list, {
    search: "",
    paginationOpts: { numItems: 5, cursor: null },
  });
  if (!overview || !recent) return <Loading fill />;
  const started = recent.page.some((invoice) => invoice.status !== "draft");
  return (
    <Page title={issuer.tradeName ?? issuer.legalName}>
      {started ? <Summary overview={overview} /> : <FirstSteps />}
      {recent.page.length > 0 ? (
        <View style={styles.block}>
          <View style={styles.blockHead}>
            <Text variant="heading" level={2}>
              {t.home.recent}
            </Text>
            <TextLink small href="/invoices">
              {t.home.seeAll}
            </TextLink>
          </View>
          <InvoiceList invoices={recent.page} label={t.home.recent} />
        </View>
      ) : null}
    </Page>
  );
}

function Summary({ overview }: { overview: Overview }) {
  const { t, locale } = useI18n();
  const wide = useWide();
  const money = (cents: number) => formatMoney(cents, "AWG", locale);
  const { nextReturn } = overview;
  return (
    <View style={wide ? styles.columns : styles.stack}>
      <View style={[styles.outstanding, wide && styles.column]}>
        <View>
          <Text style={styles.onInk}>{t.home.outstanding}</Text>
          <Text variant="display" tone="inverse" style={wide ? undefined : styles.heroNarrow}>
            {money(overview.outstandingCents)}
          </Text>
          <Text style={styles.onInk}>
            {overview.openCount > 0 ? t.home.openInvoices(overview.openCount) : t.home.nothingOpen}
          </Text>
        </View>
        {overview.overdueCount > 0 ? (
          <View style={styles.overdue}>
            <View style={styles.flex}>
              <Text variant="strong">{t.home.overdue(overview.overdueCount)}</Text>
              <Text variant="small">{money(overview.overdueCents)}</Text>
            </View>
            <Button
              small
              kind="secondary"
              label={t.home.seeOverdue}
              href={{ pathname: "/invoices", params: { status: "overdue" } }}
            />
          </View>
        ) : null}
        <View style={styles.tax}>
          <View style={styles.flex}>
            <Text variant="strong" tone="inverse">
              {t.home.nextReturn(formatMonth(nextReturn.month, locale))}
            </Text>
            <Text variant="small" style={styles.onInk}>
              {overview.regime === "small"
                ? t.home.exempt
                : `${money(nextReturn.tax.total)} · ${t.home.dueBy(formatDate(nextReturn.deadline, locale))}`}
            </Text>
          </View>
          {overview.regime === "small" ? null : (
            <Button
              small
              kind="secondary"
              label={t.home.seeTaxes}
              href={{ pathname: "/taxes", params: { month: nextReturn.month } }}
            />
          )}
        </View>
      </View>
      <View style={[styles.collected, wide && styles.column]}>
        <View>
          <Text variant="heading" level={2}>
            {t.home.collected}
          </Text>
          <Text variant="small" tone="muted">
            {t.home.collectedText}
          </Text>
        </View>
        <CollectedChart months={overview.months} />
      </View>
    </View>
  );
}

function FirstSteps() {
  const { t } = useI18n();
  const wide = useWide();
  const { logo, branding } = useCompany();
  const clients = useQuery(api.clients.list, {
    search: "",
    archived: false,
    paginationOpts: { numItems: 1, cursor: null },
  });
  const steps = [
    {
      label: t.home.startDesign,
      done: logo !== null,
      href: { pathname: "/settings", params: { section: "design" } },
    },
    { label: t.home.startClient, done: Boolean(clients?.page.length), href: "/clients" },
    { label: t.home.startInvoice, done: false, href: "/editor/new" },
  ] as const;
  const list = (
    <View style={[styles.block, wide && styles.column]}>
      <Text variant="heading" level={2}>
        {t.home.startTitle}
      </Text>
      <List label={t.home.startTitle}>
        {steps.map(({ label, done, href }, index) => (
          <ListRow key={label} href={href}>
            <View style={[styles.step, done && styles.stepDone]}>
              {done ? (
                <Icon name="check" size={16} tint={color.surface} />
              ) : (
                <Text variant="label">{index + 1}</Text>
              )}
            </View>
            <Text variant="strong" tone={done ? "muted" : "ink"} style={styles.flex}>
              {label}
            </Text>
            {done ? (
              <Text variant="small" tone="muted">
                {t.home.done}
              </Text>
            ) : (
              <Icon name="chevron-right" tint={color.faint} />
            )}
          </ListRow>
        ))}
      </List>
    </View>
  );
  if (!wide) return list;
  return (
    <View style={styles.columns}>
      {list}
      <View style={[styles.column, styles.sample]}>
        <SamplePreview branding={branding} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  columns: { flexDirection: "row", gap: space.xl },
  stack: { gap: space.xl },
  column: { flex: 1 },
  outstanding: {
    gap: space.xl,
    justifyContent: "space-between",
    padding: space.xl,
    borderRadius: radius.lg,
    backgroundColor: color.ink,
  },
  onInk: { color: "#B9C8C4" },
  heroNarrow: { fontSize: 34, lineHeight: 42 },
  overdue: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: color.sun,
  },
  tax: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingTop: space.lg,
    borderTopWidth: 1,
    borderTopColor: "#31423E",
  },
  collected: {
    gap: space.lg,
    padding: space.xl,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.line,
    justifyContent: "space-between",
  },
  sample: {
    height: 460,
    overflow: "hidden",
    padding: space.xxl,
    paddingBottom: 0,
    borderRadius: radius.lg,
    backgroundColor: color.canvas,
  },
  block: { gap: space.md },
  blockHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  step: {
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.sunSoft,
  },
  stepDone: { backgroundColor: color.sea },
});
