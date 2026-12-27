import { usePaginatedQuery } from "convex/react";
import { useState } from "react";
import { View } from "@/ui/primitives";
import { api } from "@convex/_generated/api";
import type { Doc } from "@convex/_generated/dataModel";
import { formatMoney } from "@shared/money";
import { useI18n } from "@/i18n";
import { useDebounced, useTask } from "@/lib/hooks";
import { useMutation } from "@/lib/online";
import { ArchiveFilter } from "@/ui/ArchiveFilter";
import { Button, IconButton } from "@/ui/Button";
import { EmptyState, Loading } from "@/ui/Feedback";
import { List, ListRow } from "@/ui/List";
import { LoadMore, PAGE_SIZE } from "@/ui/LoadMore";
import { Page } from "@/ui/Page";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { ItemDialog } from "./ItemDialog";

export function ItemsScreen() {
  const { t, locale } = useI18n();
  const { notify } = useToast();
  const setItemArchived = useMutation(api.items.setArchived);
  const [search, setSearch] = useState("");
  const [archived, setArchived] = useState(false);
  const [open, setOpen] = useState<Doc<"items"> | "new" | null>(null);
  const term = useDebounced(search);
  const { results, status, loadMore } = usePaginatedQuery(
    api.items.list,
    { search: term, archived },
    { initialNumItems: PAGE_SIZE },
  );
  const [toggleArchived] = useTask(async (item: Doc<"items">) => {
    await setItemArchived({ id: item._id, archived: !item.archived });
    notify(item.archived ? t.items.restoredDone : t.items.archivedDone);
  });
  const add = <Button icon="plus" label={t.items.new} onPress={() => setOpen("new")} />;
  return (
    <Page title={t.items.title} text={t.items.text} actions={add}>
      <ArchiveFilter
        searchLabel={t.items.search}
        search={search}
        onSearch={setSearch}
        archived={archived}
        onArchived={setArchived}
      />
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
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text variant="strong" lines={1}>
                    {item.description}
                  </Text>
                  {item.taxCategory === "exempt" ? (
                    <Text variant="small" tone="muted">
                      {t.items.exempt}
                    </Text>
                  ) : null}
                </View>
                <Text>{formatMoney(item.unitPriceCents, item.currency, locale)}</Text>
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
          icon="package"
          title={t.items.emptyTitle}
          text={t.items.emptyText}
          action={add}
        />
      )}
      {open ? (
        <ItemDialog
          item={open === "new" ? undefined : (results.find(({ _id }) => _id === open._id) ?? open)}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </Page>
  );
}
