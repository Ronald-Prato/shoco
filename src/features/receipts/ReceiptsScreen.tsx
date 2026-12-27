import { usePaginatedQuery } from "convex/react";
import { StyleSheet, View } from "@/ui/primitives";
import { api } from "@convex/_generated/api";
import { formatDate, timeInAruba, todayInAruba } from "@shared/dates";
import { formatMoney } from "@shared/money";
import { useI18n } from "@/i18n";
import { Button } from "@/ui/Button";
import { EmptyState, Loading } from "@/ui/Feedback";
import { List, ListRow } from "@/ui/List";
import { LoadMore, PAGE_SIZE } from "@/ui/LoadMore";
import { Page } from "@/ui/Page";
import { Text } from "@/ui/Text";

/** Where the app starts: every sale, newest first. */
export function ReceiptsScreen() {
  const { t, locale } = useI18n();
  const r = t.receipts;
  const { results, status, loadMore } = usePaginatedQuery(
    api.receipts.list,
    {},
    { initialNumItems: PAGE_SIZE },
  );
  const create = (
    <Button kind="brand" icon="receipt" label={t.nav.newReceipt} href="/receipts/new" />
  );
  const empty = status !== "LoadingFirstPage" && results.length === 0;
  return (
    <Page title={r.title} actions={empty ? null : create}>
      {status === "LoadingFirstPage" ? (
        <Loading />
      ) : empty ? (
        <EmptyState icon="receipt" title={r.emptyTitle} text={r.emptyText} action={create} />
      ) : (
        <View>
          <List label={r.title}>
            {results.map((receipt) => {
              const { _id, number, issuedAt, voided, customer, firstLine, otherLines } = receipt;
              const when = `${formatDate(todayInAruba(issuedAt), locale)}, ${timeInAruba(issuedAt)}`;
              return (
                <ListRow key={_id} href={{ pathname: "/receipts/[id]", params: { id: _id } }}>
                  <View style={styles.main}>
                    <Text variant="strong" lines={1}>
                      {otherLines > 0 ? `${firstLine} ${r.andMore(otherLines)}` : firstLine}
                    </Text>
                    <Text variant="small" tone="muted" lines={1}>
                      {[number, customer, when].filter(Boolean).join(" · ")}
                    </Text>
                  </View>
                  <View style={styles.end}>
                    <Text
                      variant="strong"
                      tone={voided ? "faint" : "ink"}
                      style={voided && styles.voided}
                    >
                      {formatMoney(receipt.totalCents, receipt.currency, locale)}
                    </Text>
                    {voided ? (
                      <Text variant="small" tone="danger">
                        {r.voided}
                      </Text>
                    ) : null}
                  </View>
                </ListRow>
              );
            })}
          </List>
          <LoadMore status={status} loadMore={loadMore} />
        </View>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  main: { flex: 1, minWidth: 0 },
  end: { alignItems: "flex-end" },
  voided: { textDecorationLine: "line-through" },
});
