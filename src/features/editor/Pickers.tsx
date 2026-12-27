import { usePaginatedQuery } from "convex/react";
import { useState } from "react";
import { View } from "@/ui/primitives";
import { api } from "@convex/_generated/api";
import type { Doc, Id } from "@convex/_generated/dataModel";
import type { ClientSnapshot, Currency } from "@shared/invoice/model";
import { RATE_SCALE, toInput } from "@shared/money";
import { ClientDialog } from "@/features/clients/ClientDialog";
import { contactOf } from "@/features/clients/contact";
import { useCompany } from "@/features/company/CompanyContext";
import { ItemSummary } from "@/features/items/ItemSummary";
import { useI18n } from "@/i18n";
import { useDebounced } from "@/lib/hooks";
import { Button } from "@/ui/Button";
import { Dialog } from "@/ui/Dialog";
import { Loading } from "@/ui/Feedback";
import { List, ListRow } from "@/ui/List";
import { LoadMore, PAGE_SIZE } from "@/ui/LoadMore";
import { SearchField } from "@/ui/SearchField";
import { Text } from "@/ui/Text";

/** Pick a client or, with the same words, add a new one. Mounted while it is open. */
export function ClientPicker({
  forInvoice,
  onPick,
  onClose,
}: {
  forInvoice?: boolean;
  onPick: (id: Id<"clients">, client: ClientSnapshot) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const { results, status, loadMore } = usePaginatedQuery(
    api.clients.list,
    { search: useDebounced(search), archived: false },
    { initialNumItems: PAGE_SIZE },
  );
  const nobodyYet = status !== "LoadingFirstPage" && results.length === 0 && !search;
  // For good: the new client arrives in the list a moment before its dialog closes, and
  // the search would come back just to take the focus from whatever is typed next.
  if (nobodyYet && !adding) setAdding(true);
  if (adding || nobodyYet) {
    return (
      <ClientDialog
        forInvoice={forInvoice}
        initialName={search.trim()}
        onClose={onClose}
        onSaved={onPick}
      />
    );
  }
  return (
    <Dialog visible title={t.editor.chooseClient} onClose={onClose}>
      <SearchField
        label={t.editor.searchClient}
        value={search}
        onChange={setSearch}
        autoFocus
        stretch
      />
      <Button
        kind="secondary"
        icon="plus"
        label={t.editor.createClient(search.trim())}
        onPress={() => setAdding(true)}
        stretch
      />
      {status === "LoadingFirstPage" ? (
        <Loading />
      ) : results.length > 0 ? (
        <List label={t.clients.title}>
          {results.map((client) => (
            <ListRow
              key={client._id}
              onPress={() => {
                onPick(client._id, client);
                onClose();
              }}
            >
              <View style={{ flex: 1 }}>
                <Text variant="strong" lines={1}>
                  {client.name}
                </Text>
                {contactOf(client) ? (
                  <Text variant="small" tone="muted" lines={1}>
                    {contactOf(client)}
                  </Text>
                ) : null}
              </View>
            </ListRow>
          ))}
        </List>
      ) : null}
      <LoadMore status={status} loadMore={loadMore} />
    </Dialog>
  );
}

export function ItemPicker({
  currency,
  onPick,
  onClose,
}: {
  /** Of the document. The prices of the items are converted to it. */
  currency: Currency;
  onPick: (item: Doc<"items">) => void;
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const { usdRate } = useCompany().invoicing;
  const [search, setSearch] = useState("");
  const { results, status, loadMore } = usePaginatedQuery(
    api.items.list,
    { search: useDebounced(search), archived: false },
    { initialNumItems: PAGE_SIZE },
  );
  return (
    <Dialog visible title={t.items.title} onClose={onClose}>
      <SearchField label={t.items.search} value={search} onChange={setSearch} autoFocus stretch />
      {status === "LoadingFirstPage" ? (
        <Loading />
      ) : results.length > 0 ? (
        <List label={t.items.title}>
          {results.map((item) => (
            <ListRow
              key={item._id}
              onPress={() => {
                onPick(item);
                onClose();
              }}
            >
              <ItemSummary item={item} />
            </ListRow>
          ))}
        </List>
      ) : (
        <Text tone="muted">{search ? t.invoices.noResults : t.editor.noSavedItems}</Text>
      )}
      {results.some((item) => item.currency !== currency) ? (
        <Text variant="small" tone="muted">
          {t.editor.savedItemsText(currency, toInput(usdRate, RATE_SCALE, locale))}
        </Text>
      ) : null}
      <LoadMore status={status} loadMore={loadMore} />
    </Dialog>
  );
}
