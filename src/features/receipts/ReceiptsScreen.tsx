import { usePaginatedQuery } from "convex/react";
import { View } from "@/ui/primitives";
import { api } from "@convex/_generated/api";
import { SalesPage } from "@/features/sales/SalesPage";
import { useI18n } from "@/i18n";
import { Button } from "@/ui/Button";
import { EmptyState, Loading } from "@/ui/Feedback";
import { LoadMore, PAGE_SIZE } from "@/ui/LoadMore";
import { space } from "@/ui/theme";
import { ReceiptList } from "./ReceiptList";

/** Where the app starts: every sale, newest first. */
export function ReceiptsScreen() {
  const { t } = useI18n();
  const r = t.receipts;
  const { results, status, loadMore } = usePaginatedQuery(
    api.receipts.list,
    {},
    { initialNumItems: PAGE_SIZE },
  );
  const create = (
    <Button small kind="brand" icon="receipt" label={t.nav.newReceipt} href="/receipts/new" />
  );
  const empty = status !== "LoadingFirstPage" && results.length === 0;
  return (
    <SalesPage section="receipts" actions={empty ? null : create}>
      {status === "LoadingFirstPage" ? (
        <Loading />
      ) : empty ? (
        <EmptyState icon="receipt" title={r.emptyTitle} text={r.emptyText} action={create} />
      ) : (
        <View style={{ gap: space.lg }}>
          <ReceiptList receipts={results} />
          <LoadMore status={status} loadMore={loadMore} />
        </View>
      )}
    </SalesPage>
  );
}
