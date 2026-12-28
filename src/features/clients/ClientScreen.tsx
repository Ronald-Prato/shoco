import { usePaginatedQuery, useQuery } from "convex/react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { type ReactNode, useState } from "react";
import { View } from "@/ui/primitives";
import { api } from "@convex/_generated/api";
import type { Doc } from "@convex/_generated/dataModel";
import { useCompany } from "@/features/company/CompanyContext";
import { InvoiceList } from "@/features/invoices/InvoiceList";
import { sellTo } from "@/features/receipts/form";
import { ReceiptList } from "@/features/receipts/ReceiptList";
import { NotFound } from "@/features/shell/NotFound";
import { useI18n } from "@/i18n";
import { useTask } from "@/lib/hooks";
import { useMutation } from "@/lib/online";
import { Button } from "@/ui/Button";
import { EmptyState, Loading } from "@/ui/Feedback";
import { LoadMore, PAGE_SIZE } from "@/ui/LoadMore";
import { Menu } from "@/ui/Menu";
import { Card } from "@/ui/Card";
import { LoadingPage, Page } from "@/ui/Page";
import { Text } from "@/ui/Text";
import { space } from "@/ui/theme";
import { useToast } from "@/ui/Toast";
import { contactOf } from "./contact";
import { ClientDialog } from "./ClientDialog";

export function ClientScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const client = useQuery(api.clients.get, { id });
  if (client === undefined) return <LoadingPage />;
  return client ? <ClientDetail client={client} /> : <NotFound />;
}

function ClientDetail({ client }: { client: Doc<"clients"> }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { _id: companyId, invoicing } = useCompany();
  const { notify } = useToast();
  const setArchived = useMutation(api.clients.setArchived);
  const [editing, setEditing] = useState(false);
  const ofClient = { clientId: client._id };
  const page = { initialNumItems: PAGE_SIZE };
  const receipts = usePaginatedQuery(api.receipts.listByClient, ofClient, page);
  const invoices = usePaginatedQuery(api.invoices.listByClient, ofClient, page);
  // Both at once, so that one does not move down when the other arrives.
  const loading = [receipts, invoices].some(({ status }) => status === "LoadingFirstPage");
  const sell = () => {
    sellTo(companyId, client, invoicing.currency, locale);
    router.push("/receipts/new");
  };
  const [toggleArchived] = useTask(async () => {
    await setArchived({ id: client._id, archived: !client.archived });
    notify(client.archived ? t.clients.restoredDone : t.clients.archivedDone);
  });
  return (
    <Page
      title={client.name}
      back={{ label: t.nav.clients, href: "/clients" }}
      actions={
        <Menu
          framed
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
      }
      head={
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          <Button kind="brand" icon="receipt" label={t.nav.newReceipt} onPress={sell} />
          <Button
            kind="secondary"
            icon="file-text"
            label={t.nav.newInvoice}
            href={{ pathname: "/editor/[key]", params: { key: "new", client: client._id } }}
          />
        </View>
      }
    >
      {contactOf(client) || client.taxId ? (
        <Card style={{ flexDirection: "row", flexWrap: "wrap", columnGap: space.xxl }}>
          <Fact label={t.clients.address} value={client.address} />
          <Fact label={t.clients.email} value={client.email} />
          <Fact label={t.clients.phone} value={client.phone} />
          <Fact label={t.clients.taxId} value={client.taxId} />
        </Card>
      ) : null}
      {loading ? (
        <Loading />
      ) : receipts.results.length + invoices.results.length === 0 ? (
        <EmptyState icon="receipt" title={t.clients.noDocuments} />
      ) : null}
      {!loading && receipts.results.length > 0 ? (
        <Documents title={t.receipts.title}>
          <ReceiptList receipts={receipts.results} showCustomer={false} />
          <LoadMore status={receipts.status} loadMore={receipts.loadMore} />
        </Documents>
      ) : null}
      {!loading && invoices.results.length > 0 ? (
        <Documents title={t.invoices.title}>
          <InvoiceList invoices={invoices.results} label={t.invoices.title} showClient={false} />
          <LoadMore status={invoices.status} loadMore={invoices.loadMore} />
        </Documents>
      ) : null}
      {editing ? (
        <ClientDialog id={client._id} client={client} onClose={() => setEditing(false)} />
      ) : null}
    </Page>
  );
}

function Documents({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: space.md }}>
      <Text variant="heading" level={2}>
        {title}
      </Text>
      {children}
    </View>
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
