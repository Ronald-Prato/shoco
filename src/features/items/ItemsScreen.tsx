import { usePaginatedQuery } from "convex/react";
import { useState } from "react";
import { StyleSheet, View } from "@/ui/primitives";
import { api } from "@convex/_generated/api";
import type { Doc } from "@convex/_generated/dataModel";
import { useI18n } from "@/i18n";
import { useDebounced, useTask } from "@/lib/hooks";
import { useMutation } from "@/lib/online";
import { Button, IconButton } from "@/ui/Button";
import { FilterChips } from "@/ui/Choice";
import { EmptyState, Loading } from "@/ui/Feedback";
import { List, ListRow } from "@/ui/List";
import { LoadMore, PAGE_SIZE } from "@/ui/LoadMore";
import { Page } from "@/ui/Page";
import { SearchField } from "@/ui/SearchField";
import { space } from "@/ui/theme";
import { useToast } from "@/ui/Toast";
import { ItemDialog } from "./ItemDialog";
import { ItemSummary } from "./ItemSummary";

const FILTERS = ["all", "product", "service", "archived"] as const;
type Filter = (typeof FILTERS)[number];

/** The inventory: products and services, each with its code. The newest goes first. */
export function ItemsScreen() {
  const { t } = useI18n();
  const { notify } = useToast();
  const setItemArchived = useMutation(api.items.setArchived);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [open, setOpen] = useState<Doc<"items"> | "new" | null>(null);
  const term = useDebounced(search);
  const archived = filter === "archived";
  const kind = filter === "product" || filter === "service" ? filter : undefined;
  const { results, status, loadMore } = usePaginatedQuery(
    api.items.list,
    { search: term, archived, kind },
    { initialNumItems: PAGE_SIZE },
  );
  const [toggleArchived] = useTask(async (item: Doc<"items">) => {
    await setItemArchived({ id: item._id, archived: !item.archived });
    notify(item.archived ? t.items.restoredDone : t.items.archivedDone);
  });
  const add = <Button icon="plus" label={t.items.new} onPress={() => setOpen("new")} />;
  return (
    <Page title={t.items.title} text={t.items.text} actions={add}>
      <View style={styles.tools}>
        <FilterChips
          label={t.clients.show}
          value={filter}
          onChange={setFilter}
          options={FILTERS.map((value) => ({ value, label: t.items.filters[value] }))}
        />
        <SearchField label={t.items.search} value={search} onChange={setSearch} />
      </View>
      {status === "LoadingFirstPage" ? (
        <Loading />
      ) : results.length > 0 ? (
        <View>
          <List label={t.items.title}>
            {results.map((item) => (
              <ListRow
                key={item._id}
                onPress={() => setOpen(item)}
                after={
                  <IconButton
                    icon={archived ? "rotate-ccw" : "archive"}
                    label={archived ? t.common.restore : t.common.archive}
                    onPress={() => toggleArchived(item)}
                  />
                }
              >
                <ItemSummary item={item} />
              </ListRow>
            ))}
          </List>
          <LoadMore status={status} loadMore={loadMore} />
        </View>
      ) : term ? (
        <EmptyState icon="search" title={t.invoices.noResults} />
      ) : archived ? (
        <EmptyState icon="archive" title={t.items.emptyArchived} />
      ) : (
        <EmptyState
          icon={kind === "service" ? "briefcase" : "package"}
          title={kind ? t.items.emptyKinds[kind] : t.items.emptyTitle}
          text={t.items.emptyText}
          action={add}
        />
      )}
      {open ? (
        <ItemDialog
          item={open === "new" ? undefined : (results.find(({ _id }) => _id === open._id) ?? open)}
          initialKind={kind}
          onClose={() => setOpen(null)}
        />
      ) : null}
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
