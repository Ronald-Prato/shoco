import { usePaginatedQuery } from "convex/react";
import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { api } from "@convex/_generated/api";
import { formatDate, timeInAruba, todayInAruba } from "@shared/dates";
import { formatMoney } from "@shared/money";
import { useCompany } from "@/features/company/CompanyContext";
import { useI18n } from "@/i18n";
import { Button } from "@/ui/Button";
import { EmptyState, Loading } from "@/ui/Feedback";
import { List, ListRow } from "@/ui/List";
import { LoadMore, PAGE_SIZE } from "@/ui/LoadMore";
import { Page, PageDock } from "@/ui/Page";
import { Text } from "@/ui/Text";
import { space } from "@/ui/theme";
import { applyNote, newForm, saleStore, toSale } from "./form";
import { useVoiceNote } from "./useVoiceNote";
import { VoiceBar } from "./VoiceBar";

/** Where the app starts: every sale, newest first. */
export function ReceiptsScreen() {
  const { t, locale } = useI18n();
  const r = t.receipts;
  const { results, status, loadMore } = usePaginatedQuery(
    api.receipts.list,
    {},
    { initialNumItems: PAGE_SIZE },
  );
  const router = useRouter();
  const { _id: companyId, invoicing } = useCompany();
  const blank = () => newForm(invoicing.currency, locale);
  // A note from here is about another sale. One left halfway comes back with Undo.
  const voice = useVoiceNote({
    sale: () => toSale(blank()),
    onHeard: (changes, transcript) => {
      const store = saleStore(companyId);
      const form = applyNote(blank(), changes, transcript);
      const { heard: _, ...before } = store.read(locale) ?? blank();
      store.write({ ...form, heard: { transcript, before } });
      router.push("/receipts/new");
    },
  });
  const create = (
    <View style={styles.create}>
      <Button
        kind="secondary"
        icon="mic"
        label={t.voice.button}
        onPress={voice.start}
        disabled={voice.phase !== "off"}
      />
      <Button kind="brand" icon="plus" label={t.nav.newReceipt} href="/receipts/new" />
    </View>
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
      {voice.phase === "off" ? null : (
        <PageDock>
          <VoiceBar voice={voice} hint={t.voice.hint} />
        </PageDock>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  create: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space.sm },
  main: { flex: 1, minWidth: 0 },
  end: { alignItems: "flex-end" },
  voided: { textDecorationLine: "line-through" },
});
