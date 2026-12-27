import type { Doc } from "@convex/_generated/dataModel";
import { formatCode } from "@shared/items";
import { formatMoney } from "@shared/money";
import { useI18n } from "@/i18n";
import { StyleSheet, View } from "@/ui/primitives";
import { Text } from "@/ui/Text";
import { font } from "@/ui/theme";
import { KindTile } from "./KindTile";

/** One product or service in a list: what it is, its code and its price. */
export function ItemSummary({ item }: { item: Doc<"items"> }) {
  const { t, locale } = useI18n();
  const { kind, code, description, taxCategory } = item;
  return (
    <>
      <KindTile kind={kind} />
      <View style={styles.main}>
        <Text variant="strong" lines={1}>
          {description}
        </Text>
        <Text variant="small" tone="muted" lines={1}>
          <Text variant="small" style={styles.code}>
            {formatCode(code)}
          </Text>
          {` · ${t.items.kinds[kind]}`}
          {taxCategory === "exempt" ? ` · ${t.items.exempt}` : ""}
        </Text>
      </View>
      <Text variant="strong">{formatMoney(item.unitPriceCents, item.currency, locale)}</Text>
    </>
  );
}

const styles = StyleSheet.create({
  main: { flex: 1, minWidth: 0 },
  code: { fontFamily: font.monoMedium },
});
