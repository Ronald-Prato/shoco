import { usePaginatedQuery, useQuery } from "convex/react";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "@/ui/primitives";
import { api } from "@convex/_generated/api";
import type { Doc } from "@convex/_generated/dataModel";
import { InvoiceList } from "@/features/invoices/InvoiceList";
import { NotFound } from "@/features/shell/NotFound";
import { useI18n } from "@/i18n";
import { useTask } from "@/lib/hooks";
import { useMutation } from "@/lib/online";
import { Button } from "@/ui/Button";
import { EmptyState, Loading } from "@/ui/Feedback";
import { LoadMore, PAGE_SIZE } from "@/ui/LoadMore";
import { Menu } from "@/ui/Menu";
import { Page } from "@/ui/Page";
import { Text } from "@/ui/Text";
import { space } from "@/ui/theme";
import { useToast } from "@/ui/Toast";
import { ClientDialog } from "./ClientDialog";

export function ClientScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const client = useQuery(api.clients.get, { id });
  if (client === undefined) return <Loading fill />;
  return client ? <ClientDetail client={client} /> : <NotFound />;
}

function ClientDetail({ client }: { client: Doc<"clients"> }) {
  const { t } = useI18n();
  const { notify } = useToast();
  const setArchived = useMutation(api.clients.setArchived);
  const [editing, setEditing] = useState(false);
  const { results, status, loadMore } = usePaginatedQuery(
    api.invoices.listByClient,
    { clientId: client._id },
    { initialNumItems: PAGE_SIZE },
  );
  const [toggleArchived] = useTask(async () => {
    await setArchived({ id: client._id, archived: !client.archived });
    notify(client.archived ? t.clients.restoredDone : t.clients.archivedDone);
  });
  return (
    <Page
      title={client.name}
      before={
        <View style={{ alignSelf: "flex-start", marginLeft: -space.md, marginBottom: -space.md }}>
          <Button small kind="ghost" icon="chevron-left" label={t.nav.clients} href="/clients" />
        </View>
      }
      actions={
        <>
          <Button
            icon="plus"
            label={t.clients.invoice}
            href={{ pathname: "/editor/[key]", params: { key: "new", client: client._id } }}
          />
          <Menu
            label={t.common.more}
            items={[
              { icon: "pencil", label: t.common.edit, onPress: () => setEditing(true) },
              {
                icon: client.archived ? "rotate-ccw" : "archive",
                label: client.archived ? t.common.restore : t.common.archive,
                onPress: toggleArchived,
              },
            ]}
          />
        </>
      }
    >
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.xxl }}>
        <Fact label={t.clients.address} value={client.address} />
        <Fact label={t.clients.email} value={client.email} />
        <Fact label={t.clients.phone} value={client.phone} />
        <Fact label={t.clients.taxId} value={client.taxId} />
      </View>
      {status === "LoadingFirstPage" ? (
        <Loading />
      ) : results.length > 0 ? (
        <>
          <InvoiceList invoices={results} label={t.invoices.title} showClient={false} />
          <LoadMore status={status} loadMore={loadMore} />
        </>
      ) : (
        <EmptyState icon="file-text" title={t.clients.noDocuments} />
      )}
      {editing ? (
        <ClientDialog id={client._id} client={client} onClose={() => setEditing(false)} />
      ) : null}
    </Page>
  );
}

function Fact({ label, value }: { label: string; value: string | undefined }) {
  if (!value) return null;
  return (
    <View style={{ gap: 2, maxWidth: "100%" }}>
      <Text variant="label" tone="muted">
        {label}
      </Text>
      <Text selectable>{value}</Text>
    </View>
  );
}
