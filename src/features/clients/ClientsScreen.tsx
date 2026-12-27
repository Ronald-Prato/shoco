import { usePaginatedQuery } from "convex/react";
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "@/ui/primitives";
import { api } from "@convex/_generated/api";
import { useI18n } from "@/i18n";
import { useDebounced, useWide } from "@/lib/hooks";
import { Button } from "@/ui/Button";
import { ArchiveFilter } from "@/ui/ArchiveFilter";
import { BackLink } from "@/ui/BackLink";
import { EmptyState, Loading } from "@/ui/Feedback";
import { Icon } from "@/ui/Icon";
import { List, ListRow } from "@/ui/List";
import { LoadMore, PAGE_SIZE } from "@/ui/LoadMore";
import { Page } from "@/ui/Page";
import { Text } from "@/ui/Text";
import { color } from "@/ui/theme";
import { ClientDialog } from "./ClientDialog";

export function ClientsScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const wide = useWide();
  const [search, setSearch] = useState("");
  const [archived, setArchived] = useState(false);
  const [adding, setAdding] = useState(false);
  const term = useDebounced(search);
  const { results, status, loadMore } = usePaginatedQuery(
    api.clients.list,
    { search: term, archived },
    { initialNumItems: PAGE_SIZE },
  );
  const add = <Button icon="plus" label={t.clients.new} onPress={() => setAdding(true)} />;
  return (
    <Page
      title={t.clients.title}
      // On a phone the menu has no place for the clients: they are reached from the invoices.
      before={wide ? null : <BackLink label={t.nav.invoices} href="/invoices" />}
      actions={add}
    >
      <ArchiveFilter
        searchLabel={t.clients.search}
        search={search}
        onSearch={setSearch}
        archived={archived}
        onArchived={setArchived}
      />
      {status === "LoadingFirstPage" ? (
        <Loading />
      ) : results.length > 0 ? (
        <View>
          <List label={t.clients.title}>
            {results.map((client) => (
              <ListRow
                key={client._id}
                href={{ pathname: "/clients/[id]", params: { id: client._id } }}
              >
                <View style={{ flex: 1 }}>
                  <Text variant="strong" lines={1}>
                    {client.name}
                  </Text>
                  <Text variant="small" tone="muted" lines={1}>
                    {client.address.replace(/\s*\n\s*/g, ", ")}
                  </Text>
                </View>
                <Icon name="chevron-right" tint={color.faint} />
              </ListRow>
            ))}
          </List>
          <LoadMore status={status} loadMore={loadMore} />
        </View>
      ) : term ? (
        <EmptyState icon="search" title={t.invoices.noResults} />
      ) : archived ? (
        <EmptyState icon="archive" title={t.clients.emptyArchived} />
      ) : (
        <EmptyState
          icon="users"
          title={t.clients.emptyTitle}
          text={t.clients.emptyText}
          action={add}
        />
      )}
      {adding ? (
        <ClientDialog
          onClose={() => setAdding(false)}
          onSaved={(id) => router.push({ pathname: "/clients/[id]", params: { id } })}
        />
      ) : null}
    </Page>
  );
}
