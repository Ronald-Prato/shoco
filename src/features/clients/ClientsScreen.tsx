import { usePaginatedQuery } from "convex/react";
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "@/ui/primitives";
import { api } from "@convex/_generated/api";
import { useI18n } from "@/i18n";
import { useDebounced } from "@/lib/hooks";
import { Button } from "@/ui/Button";
import { ArchiveFilter } from "@/ui/ArchiveFilter";
import { Avatar } from "@/ui/Avatar";
import { EmptyState, Loading } from "@/ui/Feedback";
import { Icon } from "@/ui/Icon";
import { List, ListRow } from "@/ui/List";
import { LoadMore, PAGE_SIZE } from "@/ui/LoadMore";
import { Page } from "@/ui/Page";
import { Text } from "@/ui/Text";
import { SearchField } from "@/ui/SearchField";
import { color, space } from "@/ui/theme";
import { contactOf } from "./contact";
import { ClientDialog } from "./ClientDialog";

export function ClientsScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [archived, setArchived] = useState(false);
  const [adding, setAdding] = useState(false);
  const term = useDebounced(search);
  const { results, status, loadMore } = usePaginatedQuery(
    api.clients.list,
    { search: term, archived },
    { initialNumItems: PAGE_SIZE },
  );
  const add = (
    <Button small kind="brand" icon="plus" label={t.clients.new} onPress={() => setAdding(true)} />
  );
  return (
    <Page
      title={t.clients.title}
      actions={add}
      head={<ArchiveFilter archived={archived} onArchived={setArchived} />}
    >
      <SearchField label={t.clients.search} value={search} onChange={setSearch} />
      {status === "LoadingFirstPage" ? (
        <Loading />
      ) : results.length > 0 ? (
        <View style={{ gap: space.lg }}>
          <List label={t.clients.title}>
            {results.map((client) => (
              <ListRow
                key={client._id}
                href={{ pathname: "/clients/[id]", params: { id: client._id } }}
              >
                <Avatar name={client.name} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text variant="strong" lines={1}>
                    {client.name}
                  </Text>
                  {contactOf(client) ? (
                    <Text variant="small" tone="muted" lines={1}>
                      {contactOf(client)}
                    </Text>
                  ) : null}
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
