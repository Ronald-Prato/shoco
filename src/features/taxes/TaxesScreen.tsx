import { useConvex, usePaginatedQuery, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { api } from "@convex/_generated/api";
import { csvLines, toCsv } from "@shared/csv";
import { addMonths, formatDate, formatMonth, isIsoMonth, monthOf } from "@shared/dates";
import { BPS_SCALE, formatMoney } from "@shared/money";
import { FIRST_TAX_MONTH } from "@shared/tax";
import { useI18n } from "@/i18n";
import { openLink, saveFile } from "@/lib/browser";
import { useTask, useToday, useWide } from "@/lib/hooks";
import { pagesOf } from "@/lib/pages";
import { Button, IconButton } from "@/ui/Button";
import { EmptyState, Loading, Notice } from "@/ui/Feedback";
import { Headline } from "@/ui/Headline";
import { List, ListRow } from "@/ui/List";
import { LoadMore, PAGE_SIZE } from "@/ui/LoadMore";
import { Page } from "@/ui/Page";
import { Text } from "@/ui/Text";
import { TextLink } from "@/ui/TextLink";
import { color, radius, space } from "@/ui/theme";

/** The online portal of the tax office, where returns are filed and paid. */
const BOI = "https://www.impuesto.aw/boi-diensten";
const TAX_SETTINGS = { pathname: "/settings", params: { section: "taxes" } } as const;

type Report = FunctionReturnType<typeof api.reports.month>;
type TaxEntry = FunctionReturnType<
  typeof api.payments.listByMonth | typeof api.invoices.listByMonth
>["page"][number];

export function TaxesScreen() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const current = monthOf(useToday());
  const params = useLocalSearchParams<{ month?: string }>();
  const month = params.month && isIsoMonth(params.month) ? params.month : current;
  const report = useQuery(api.reports.month, { month });
  // Sales on the cash basis and then the ones on the invoice basis. Almost always one is empty.
  const page = { initialNumItems: PAGE_SIZE };
  const collected = usePaginatedQuery(api.payments.listByMonth, { month }, page);
  const invoiced = usePaginatedQuery(api.invoices.listByMonth, { month }, page);
  const first = collected.status === "Exhausted" ? invoiced : collected;
  const results: TaxEntry[] =
    collected.status === "Exhausted"
      ? [...collected.results, ...invoiced.results]
      : collected.results;
  const loading = !report || (results.length === 0 && first.status === "LoadingFirstPage");
  const convex = useConvex();
  const [exportCsv, exporting] = useTask(async () => {
    const parts = [toCsv([t.taxes.csv])];
    for (const list of [api.payments.listByMonth, api.invoices.listByMonth]) {
      const pages = pagesOf<TaxEntry>((paginationOpts) =>
        convex.query(list, { month, paginationOpts }),
      );
      for await (const entries of pages) {
        const rows = entries.map((entry) => [
          entry.date,
          entry.number,
          entry.clientName,
          entry.currency,
          entry.amountCents / 100,
          entry.awgCents / 100,
          entry.awgTaxableCents / 100,
          entry.taxDate,
        ]);
        parts.push(csvLines(rows));
      }
    }
    saveFile(new Blob(parts, { type: "text/csv" }), `shoco-${month}.csv`);
  });
  const show = (next: string) => router.setParams({ month: next });
  return (
    <Page
      title={t.taxes.title}
      actions={
        <View style={styles.switcher}>
          <IconButton
            icon="chevron-left"
            label={t.taxes.previous}
            onPress={() => show(addMonths(month, -1))}
          />
          <View style={styles.month}>
            <Text variant="strong" align="center" live>
              {formatMonth(month, locale)}
            </Text>
          </View>
          <IconButton
            icon="chevron-right"
            label={t.taxes.next}
            disabled={month >= current}
            onPress={() => show(addMonths(month, 1))}
          />
        </View>
      }
    >
      {!report ? (
        <Loading />
      ) : report.regime === "small" ? (
        <Notice>
          <Text variant="strong">{t.taxes.smallTitle}</Text>
          <Text>{t.taxes.smallText}</Text>
          <TextLink small href={TAX_SETTINGS}>
            {t.taxes.changeBasis}
          </TextLink>
        </Notice>
      ) : (
        <Due report={report} />
      )}
      <View style={styles.entries}>
        <View style={styles.entriesHead}>
          <Text variant="heading" level={2}>
            {t.taxes.entries}
          </Text>
          {results.length > 0 ? (
            <Button
              small
              kind="secondary"
              icon="download"
              label={t.taxes.export}
              onPress={exportCsv}
              loading={exporting}
            />
          ) : null}
        </View>
        {loading ? (
          <Loading />
        ) : results.length > 0 ? (
          <List label={t.taxes.entries}>
            {results.map((entry) => (
              <ListRow
                key={entry._id}
                href={{ pathname: "/invoices/[id]", params: { id: entry.invoiceId } }}
              >
                <View style={styles.flex}>
                  <Text variant="strong" lines={1}>
                    {entry.clientName}
                  </Text>
                  <Text variant="small" tone="muted">
                    {[
                      entry.number,
                      formatDate(entry.date, locale),
                      entry.awgCents === 0 ? t.taxes.adjustment : null,
                      entry.taxDate < entry.date
                        ? t.taxes.late(formatDate(entry.taxDate, locale))
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                </View>
                <View>
                  <Text variant="strong" align="right">
                    {formatMoney(
                      entry.awgCents === 0 ? entry.awgTaxableCents : entry.awgCents,
                      "AWG",
                      locale,
                    )}
                  </Text>
                  {entry.currency === "AWG" ? null : (
                    <Text variant="small" tone="muted" align="right">
                      {formatMoney(entry.amountCents, entry.currency, locale)}
                    </Text>
                  )}
                </View>
              </ListRow>
            ))}
          </List>
        ) : (
          <EmptyState
            icon="receipt"
            title={t.taxes.noEntries}
            text={report?.regime === "standard" ? t.taxes.noEntriesText : undefined}
          />
        )}
        <LoadMore status={first.status} loadMore={first.loadMore} />
      </View>
    </Page>
  );
}

function Due({ report }: { report: Report }) {
  const { t, locale } = useI18n();
  const wide = useWide();
  const money = (cents: number) => formatMoney(cents, "AWG", locale);
  const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 2 });
  const { tax, rates } = report;
  return (
    <View style={wide ? styles.columns : styles.stack}>
      <View style={[styles.due, wide && styles.flex]}>
        {tax && rates ? (
          <>
            <View>
              <Text tone="muted">{t.taxes.total}</Text>
              <Headline>{money(tax.total)}</Headline>
              <Text>{t.taxes.fileBy(formatDate(report.deadline, locale))}</Text>
            </View>
            <View style={styles.parts}>
              {(["bbo", "bavp", "bazv"] as const).map((name) => (
                <View key={name} style={styles.part}>
                  <Text>
                    {name.toUpperCase()}{" "}
                    <Text tone="muted">{percent.format(rates[name] / BPS_SCALE)}</Text>
                  </Text>
                  <Text variant="strong">{money(tax[name])}</Text>
                </View>
              ))}
            </View>
          </>
        ) : (
          <View>
            <Text variant="heading">{t.taxes.noRates(formatMonth(FIRST_TAX_MONTH, locale))}</Text>
            <Text>{t.taxes.noRatesText}</Text>
          </View>
        )}
        <Button
          kind="secondary"
          icon="external-link"
          label={t.taxes.openBoi}
          onPress={() => openLink(BOI)}
          stretch
        />
      </View>
      <View style={[styles.stack, wide && styles.flex]}>
        <View style={styles.parts}>
          <View style={styles.part}>
            <Text variant="strong">{t.taxes.turnover}</Text>
            <Text variant="strong">{money(report.turnoverCents)}</Text>
          </View>
          <View style={styles.part}>
            <Text tone="muted">{t.taxes.taxable}</Text>
            <Text>{money(report.taxableCents)}</Text>
          </View>
          <View style={styles.part}>
            <Text tone="muted">{t.taxes.exempt}</Text>
            <Text>{money(report.exemptCents)}</Text>
          </View>
        </View>
        <Text variant="small" tone="muted">
          {[
            report.basis === "cash" ? t.taxes.cashBasis : t.taxes.invoiceBasis,
            report.otherBasis ? t.taxes.otherBasis : null,
            "",
          ]
            .filter((text) => text !== null)
            .join(" ")}
          <TextLink small href={TAX_SETTINGS}>
            {t.taxes.changeBasis}
          </TextLink>
        </Text>
        <Text variant="small" tone="muted">
          {t.taxes.disclaimer}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  switcher: { flexDirection: "row", alignItems: "center" },
  month: { minWidth: 132 },
  columns: { flexDirection: "row", gap: space.xxxl, alignItems: "flex-start" },
  stack: { gap: space.xl },
  due: {
    gap: space.xl,
    padding: space.xl,
    borderRadius: radius.lg,
    backgroundColor: color.seaSoft,
  },
  parts: { gap: space.sm },
  part: { flexDirection: "row", justifyContent: "space-between", gap: space.lg },
  entries: { gap: space.md },
  entriesHead: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
});
