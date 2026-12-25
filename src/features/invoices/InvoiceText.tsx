import { StyleSheet, View } from "react-native";
import { formatDate } from "@shared/dates";
import { DOCUMENT_LABELS } from "@shared/invoice/labels";
import type { InvoiceDocument } from "@shared/invoice/model";
import { formatMoney, formatQuantity, lineTotal } from "@shared/money";
import { Text } from "@/ui/Text";
import { color, space } from "@/ui/theme";

/**
 * A document as plain text, in its own language: comfortable to read on a phone,
 * and what screen readers get instead of the drawing of the page.
 */
export function InvoiceText({ document }: { document: InvoiceDocument }) {
  const { language, currency, totals, issuer, client } = document;
  const labels = DOCUMENT_LABELS[language];
  const money = (cents: number) => formatMoney(cents, currency, language);
  const facts = [
    [labels.from, [issuer.legalName, issuer.address].filter(Boolean).join("\n")],
    [labels.persoonsnummer, issuer.persoonsnummer],
    [labels.billTo, [client.name, client.address].filter(Boolean).join("\n")],
    [labels.issueDate, document.issueDate && formatDate(document.issueDate, language)],
    [labels.supplyDate, document.supplyDate && formatDate(document.supplyDate, language)],
    [labels.dueDate, document.dueDate && formatDate(document.dueDate, language)],
    [labels.creditOf, document.creditOfNumber],
    [labels.creditReason, document.creditReason],
    [labels.reference, document.reference],
  ] as const;
  const after = [
    [labels.payment, document.paymentInstructions],
    [labels.notes, document.notes],
  ] as const;
  return (
    <View style={styles.stack}>
      <View style={styles.facts}>
        {facts.map(([label, value]) =>
          value ? (
            <View key={label} style={styles.fact}>
              <Text variant="small" tone="muted" style={styles.label}>
                {label}
              </Text>
              <Text variant="small" style={styles.value}>
                {value}
              </Text>
            </View>
          ) : null,
        )}
      </View>
      <View role="list">
        {document.lines.map((line, index) => (
          <View key={index} role="listitem" style={styles.line}>
            <View style={styles.value}>
              <Text>{line.description}</Text>
              <Text variant="small" tone="muted">
                {`${formatQuantity(line.quantityMilli, language)} × ${money(line.unitPriceCents)}`}
              </Text>
            </View>
            <Text>{money(lineTotal(line.quantityMilli, line.unitPriceCents))}</Text>
          </View>
        ))}
        {totals.discountCents > 0 ? (
          <View role="listitem" style={styles.line}>
            <Text style={styles.value}>{labels.discount}</Text>
            <Text>{money(-totals.discountCents)}</Text>
          </View>
        ) : null}
        <View role="listitem" style={styles.line}>
          <Text variant="strong" style={styles.value}>
            {document.kind === "credit" ? labels.totalCredit : labels.total}
          </Text>
          <Text variant="strong">{money(totals.totalCents)}</Text>
        </View>
      </View>
      {after.map(([label, value]) =>
        value ? (
          <View key={label}>
            <Text variant="small" tone="muted">
              {label}
            </Text>
            <Text selectable>{value}</Text>
          </View>
        ) : null,
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.lg },
  facts: { gap: 6 },
  fact: { flexDirection: "row", gap: space.md },
  label: { width: 116 },
  value: { flex: 1, minWidth: 0 },
  line: {
    flexDirection: "row",
    gap: space.md,
    paddingVertical: space.sm + 2,
    borderTopWidth: 1,
    borderTopColor: color.line,
  },
});
