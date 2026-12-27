import { usePaginatedQuery } from "convex/react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "@/ui/primitives";
import { api } from "@convex/_generated/api";
import type { InvoiceStatus } from "@shared/invoice/model";
import { useI18n } from "@/i18n";
import { useDebounced, useToday } from "@/lib/hooks";
import { Button } from "@/ui/Button";
import { FilterChips } from "@/ui/Choice";
import { EmptyState, Loading } from "@/ui/Feedback";
import { LoadMore, PAGE_SIZE } from "@/ui/LoadMore";
import { Page } from "@/ui/Page";
import { SearchField } from "@/ui/SearchField";
import { space } from "@/ui/theme";
import { InvoiceList } from "./InvoiceList";

const FILTERS = ["all", "draft", "open", "overdue", "paid", "refund", "issued"] as const;
type Filter = (typeof FILTERS)[number];

function toFilter(value: string | undefined): Filter {
  return FILTERS.find((filter) => filter === value) ?? "all";
}

export function InvoicesScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const today = useToday();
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
  const untouched = filter === "all" && !term;
  return (
    <Page title={t.invoices.title}>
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
      ) : untouched ? (
        <EmptyState
          icon="file-text"
          title={t.invoices.emptyTitle}
          text={t.invoices.emptyText}
          action={<Button icon="plus" label={t.nav.newInvoice} href="/editor/new" />}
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
