import { StyleSheet, View } from "react-native";
import { documentFacts, type Fact } from "@shared/invoice/facts";
import type { InvoiceDocument } from "@shared/invoice/model";
import { formatMoney, formatQuantity, lineTotal } from "@shared/money";
import { Text } from "@/ui/Text";
import { color, space } from "@/ui/theme";

/**
 * A document as plain text, in its own language: comfortable to read on a phone,
 * and what screen readers get instead of the drawing of the page.
 */
export function InvoiceText({ document }: { document: InvoiceDocument }) {
  const { language, currency } = document;
  const facts = documentFacts(document);
  const money = (cents: number) => formatMoney(cents, currency, language);
  const parties = [facts.issuer, facts.client].map(({ heading, name, details }): Fact => {
    return { label: heading, value: [name, ...details].filter(Boolean).join("\n") };
  });
  return (
    <View style={styles.stack}>
      <View style={styles.facts}>
        {[...parties, ...facts.dates, ...facts.reference].map(({ label, value }) => (
          <View key={label} style={styles.fact}>
            <Text variant="small" tone="muted" style={styles.label}>
              {label}
            </Text>
            <Text variant="small" style={styles.value}>
              {value}
            </Text>
          </View>
        ))}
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
        {facts.sums.map(({ label, value }) => (
          <View key={label} role="listitem" style={styles.line}>
            <Text style={styles.value}>{label}</Text>
            <Text>{value}</Text>
          </View>
        ))}
        <View role="listitem" style={styles.line}>
          <Text variant="strong" style={styles.value}>
            {facts.total.label}
          </Text>
          <Text variant="strong">{facts.total.value}</Text>
        </View>
        {facts.remarks.map((remark) => (
          <Text key={remark} variant="small" tone="muted" align="right">
            {remark}
          </Text>
        ))}
      </View>
      {facts.paragraphs.map(({ label, value }) => (
        <View key={label}>
          <Text variant="small" tone="muted">
            {label}
          </Text>
          <Text selectable>{value}</Text>
        </View>
      ))}
      {document.footer ? (
        <Text variant="small" tone="muted">
          {document.footer}
        </Text>
      ) : null}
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
