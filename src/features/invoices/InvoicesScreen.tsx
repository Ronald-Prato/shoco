import { usePaginatedQuery, useQuery } from "convex/react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "@/ui/primitives";
import { api } from "@convex/_generated/api";
import type { InvoiceStatus } from "@shared/invoice/model";
import { useI18n } from "@/i18n";
import { useDebounced, useToday, useWide } from "@/lib/hooks";
import { Button } from "@/ui/Button";
import { FilterChips } from "@/ui/Choice";
import { EmptyState, Loading } from "@/ui/Feedback";
import { LoadMore, PAGE_SIZE } from "@/ui/LoadMore";
import { Page } from "@/ui/Page";
import { SearchField } from "@/ui/SearchField";
import { space } from "@/ui/theme";
import { InvoiceList } from "./InvoiceList";
import { Owed } from "./Owed";

const FILTERS = ["all", "draft", "open", "overdue", "paid", "refund", "issued"] as const;
type Filter = (typeof FILTERS)[number];

function toFilter(value: string | undefined): Filter {
  return FILTERS.find((filter) => filter === value) ?? "all";
}

export function InvoicesScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const today = useToday();
  const wide = useWide();
  const filter = toFilter(useLocalSearchParams<{ status?: string }>().status);
  const [search, setSearch] = useState("");
  const term = useDebounced(search);
  const status: InvoiceStatus | undefined =
    filter === "all" ? undefined : filter === "overdue" ? "open" : filter;
  const {
    results,
    status: loading,
    loadMore,
  } = usePaginatedQuery(
    api.invoices.list,
    { search: term, status, dueBefore: filter === "overdue" ? today : undefined },
    { initialNumItems: PAGE_SIZE },
  );
  const overview = useQuery(api.reports.overview, { today });
  const untouched = filter === "all" && !term;
  const empty = untouched && loading !== "LoadingFirstPage" && results.length === 0;
  const create = (
    <Button kind="brand" icon="file-text" label={t.nav.newInvoice} href="/editor/new" />
  );
  // All at once, so that nothing moves down when what is owed arrives.
  if (!overview) return <Loading fill />;
  return (
    <Page
      title={t.invoices.title}
      actions={
        <>
          {wide ? null : (
            <Button kind="secondary" icon="users" label={t.nav.clients} href="/clients" />
          )}
          {empty ? null : create}
        </>
      }
    >
      {overview.openCount > 0 ? <Owed overview={overview} /> : null}
      <View style={styles.tools}>
        <FilterChips
          label={t.invoices.filter}
          value={filter}
          onChange={(next) => router.setParams({ status: next === "all" ? undefined : next })}
          options={FILTERS.map((value) => ({
            value,
            label:
              value === "all"
                ? t.invoices.all
                : value === "draft"
                  ? t.invoices.drafts
                  : value === "issued"
                    ? t.invoices.creditNotes
                    : t.status[value],
          }))}
        />
        <SearchField label={t.invoices.search} value={search} onChange={setSearch} />
      </View>
      {loading === "LoadingFirstPage" ? (
        <Loading />
      ) : results.length > 0 ? (
        <>
          <InvoiceList invoices={results} label={t.invoices.title} />
          <LoadMore status={loading} loadMore={loadMore} />
        </>
      ) : empty ? (
        <EmptyState
          icon="file-text"
          title={t.invoices.emptyTitle}
          text={t.invoices.emptyText}
          action={create}
        />
      ) : (
        <EmptyState icon="search" title={t.invoices.noResults} text={t.invoices.noResultsText} />
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  tools: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
  },
});
