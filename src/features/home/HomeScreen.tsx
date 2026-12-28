import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { StyleSheet, View } from "@/ui/primitives";
import { api } from "@convex/_generated/api";
import { formatDate, formatMonth } from "@shared/dates";
import { formatMoney } from "@shared/money";
import { useCompany } from "@/features/company/CompanyContext";
import { SamplePreview } from "@/features/company/SamplePreview";
import { InvoiceList } from "@/features/invoices/InvoiceList";
import { Owed } from "@/features/invoices/Owed";
import { useI18n } from "@/i18n";
import { useToday, useWide } from "@/lib/hooks";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Section } from "@/ui/Section";
import { Icon } from "@/ui/Icon";
import { List, ListRow } from "@/ui/List";
import { LoadingPage, Page } from "@/ui/Page";
import { Text } from "@/ui/Text";
import { TextLink } from "@/ui/TextLink";
import { color, radius, space } from "@/ui/theme";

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
  if (!overview || !recent) return <LoadingPage />;
  return (
    <Page
      title={issuer.tradeName ?? issuer.legalName}
      head={lastInvoiceDate ? <Summary overview={overview} /> : null}
    >
      {lastInvoiceDate ? <Collected months={overview.months} /> : <FirstSteps />}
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
  const { nextReturn } = overview;
  return (
    <Owed overview={overview}>
      <View style={styles.tax}>
        <View style={styles.flex}>
          <Text variant="strong">{t.home.nextReturn(formatMonth(nextReturn.month, locale))}</Text>
          <Text variant="small" tone="muted">
            {nextReturn.regime === "small"
              ? t.home.exempt
              : [
                  nextReturn.tax && formatMoney(nextReturn.tax.total, "AWG", locale),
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
    </Owed>
  );
}

function Collected({ months }: Pick<Overview, "months">) {
  const { t } = useI18n();
  return (
    <Section title={t.home.collected} text={t.home.collectedText}>
      <CollectedChart months={months} />
    </Section>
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
      <Card style={styles.first}>
        <View style={styles.firstText}>
          <Text variant="title" level={2}>
            {t.home.startTitle}
          </Text>
          <Text>{t.home.startText}</Text>
        </View>
        <Button icon="plus" label={t.home.startInvoice} href="/editor/new" />
      </Card>
      <View style={styles.block}>
        <Text variant="label" tone="muted">
          {t.home.startOther}
        </Text>
        <List label={t.home.startOther}>
          {PREPARE.map(({ key, icon, href }) => (
            <ListRow key={key} href={href}>
              <Icon name={icon} tint={color.accent} />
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
  tax: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingTop: space.lg,
    borderTopWidth: 1,
    borderTopColor: color.line,
  },
  sample: {
    height: 460,
    overflow: "hidden",
    paddingHorizontal: space.xl,
    borderRadius: radius.lg,
  },
  block: { gap: space.md },
  blockHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  first: {
    gap: space.xl,
    alignItems: "flex-start",
  },
  firstText: { gap: space.xs },
});
