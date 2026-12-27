import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { StyleSheet, View } from "@/ui/primitives";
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
import { Headline } from "@/ui/Headline";
import { Icon } from "@/ui/Icon";
import { List, ListRow } from "@/ui/List";
import { Page } from "@/ui/Page";
import { Text } from "@/ui/Text";
import { TextLink } from "@/ui/TextLink";
import { alwaysLight, color, radius, space } from "@/ui/theme";

import { CollectedChart } from "./CollectedChart";

type Overview = FunctionReturnType<typeof api.reports.overview>;

export function HomeScreen() {
  const { t } = useI18n();
  const today = useToday();
  const { issuer, lastInvoiceDate } = useCompany();
  const overview = useQuery(api.reports.overview, { today });
  const recent = useQuery(api.invoices.list, {
    search: "",
    paginationOpts: { numItems: 5, cursor: null },
  });
  if (!overview || !recent) return <Loading fill />;
  return (
    <Page title={issuer.tradeName ?? issuer.legalName}>
      {lastInvoiceDate ? <Summary overview={overview} /> : <FirstSteps />}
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
          <Headline tone="onDark">{money(overview.outstandingCents)}</Headline>
          <Text style={styles.onInk}>
            {overview.openCount > 0 ? t.home.openInvoices(overview.openCount) : t.home.nothingOpen}
          </Text>
        </View>
        {overview.overdueCount > 0 ? (
          <View {...alwaysLight} style={styles.overdue}>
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
            <Text variant="strong" tone="onDark">
              {t.home.nextReturn(formatMonth(nextReturn.month, locale))}
            </Text>
            <Text variant="small" style={styles.onInk}>
              {nextReturn.regime === "small"
                ? t.home.exempt
                : [
                    nextReturn.tax && money(nextReturn.tax.total),
                    t.home.dueBy(formatDate(nextReturn.deadline, locale)),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
            </Text>
          </View>
          {nextReturn.regime === "small" ? null : (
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

/** Before the first invoice. Nothing else is needed to make it, so it comes first. */
const PREPARE = [
  { key: "startClients", icon: "users", href: "/clients" },
  { key: "startItems", icon: "package", href: "/items" },
  {
    key: "startDesign",
    icon: "settings",
    href: { pathname: "/settings", params: { section: "design" } },
  },
] as const;

function FirstSteps() {
  const { t } = useI18n();
  const wide = useWide();
  const { logo, branding } = useCompany();
  const start = (
    <View style={[styles.stack, wide && styles.column]}>
      <View style={styles.first}>
        <View style={styles.firstText}>
          <Text variant="title" level={2}>
            {t.home.startTitle}
          </Text>
          <Text>{t.home.startText}</Text>
        </View>
        <Button icon="plus" label={t.home.startInvoice} href="/editor/new" />
      </View>
      <View style={styles.block}>
        <Text variant="label" tone="muted">
          {t.home.startOther}
        </Text>
        <List label={t.home.startOther}>
          {PREPARE.map(({ key, icon, href }) => (
            <ListRow key={key} href={href}>
              <Icon name={icon} tint={color.sea} />
              <Text style={styles.flex}>{t.home[key]}</Text>
              <Icon name="chevron-right" tint={color.faint} />
            </ListRow>
          ))}
        </List>
      </View>
    </View>
  );
  if (!wide) return start;
  return (
    <View style={styles.columns}>
      {start}
      <View style={[styles.column, styles.sample]}>
        <SamplePreview cropped design={{ branding, logo }} />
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
    backgroundColor: color.panel,
  },
  onInk: { color: color.panelMuted },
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
    borderTopColor: color.panelLine,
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
  first: {
    gap: space.xl,
    alignItems: "flex-start",
    padding: space.xl,
    borderRadius: radius.lg,
    backgroundColor: color.seaSoft,
  },
  firstText: { gap: space.xs },
});
