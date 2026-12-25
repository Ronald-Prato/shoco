import { useState } from "react";
import { StyleSheet, View } from "react-native";
import type { Finding } from "@shared/invoice/compliance";
import type { Currency } from "@shared/invoice/model";
import { LIMITS } from "@shared/limits";
import { centsToInput, convert, formatAmount, lineTotal } from "@shared/money";
import { useI18n } from "@/i18n";
import { Button, IconButton } from "@/ui/Button";
import { Checkbox } from "@/ui/Choice";
import { BareInput } from "@/ui/Field";
import { Text } from "@/ui/Text";
import { color, space } from "@/ui/theme";
import { emptyLine, isInvalid, type LineForm, toLine } from "./form";
import { ItemPicker } from "./Pickers";

type Props = {
  lines: LineForm[];
  onChange: (lines: LineForm[]) => void;
  /** Problems to show next to the fields, after a first attempt to issue. */
  findings: readonly Finding[];
  /** Offers to exempt each line from the turnover taxes. */
  showExempt: boolean;
  currency: Currency;
  /** Florins per dollar, for saved items in the other currency. */
  usdRate: number;
  /** Of the form, in pixels. */
  width: number;
};

/** Of the widest digit in the "strong" text. */
const DIGIT_WIDTH = 9;
const COLUMNS = { quantity: 76, price: 116, remove: 40 };
/** With less than this for the description, a line takes two rows. */
const DESCRIPTION_WIDTH = 180;

export function LinesEditor(props: Props) {
  const { lines, onChange, findings, showExempt, currency, usdRate, width } = props;
  const { t, locale } = useI18n();
  const e = t.editor;
  const [picking, setPicking] = useState(false);
  // Every row gives the amounts the room that the longest one needs.
  const longest = Math.max(
    ...lines.map(toLine).map(({ quantityMilli, unitPriceCents }) => {
      return formatAmount(lineTotal(quantityMilli, unitPriceCents), locale).length;
    }),
  );
  const amountWidth = Math.max(88, longest * DIGIT_WIDTH);
  const taken = COLUMNS.quantity + COLUMNS.price + amountWidth + COLUMNS.remove + 4 * space.sm;
  const roomy = width - taken >= DESCRIPTION_WIDTH;
  const update = (index: number, change: Partial<LineForm>) =>
    onChange(lines.map((line, position) => (position === index ? { ...line, ...change } : line)));
  // A picked item takes the place of an empty last line.
  const last = lines.at(-1);
  const kept = last && !last.description && !last.price ? lines.slice(0, -1) : lines;
  const full = lines.length >= LIMITS.lines;
  const insert = (line: LineForm) => {
    if (kept.length < LIMITS.lines) onChange([...kept, line]);
  };
  return (
    <View style={styles.stack}>
      {roomy ? (
        <View style={styles.row} aria-hidden>
          <Text variant="label" tone="muted" style={styles.description}>
            {e.description}
          </Text>
          <Text variant="label" tone="muted" style={styles.quantity} align="right">
            {e.quantity}
          </Text>
          <Text variant="label" tone="muted" style={styles.price} align="right">
            {e.unitPrice}
          </Text>
          <Text variant="label" tone="muted" style={{ width: amountWidth }} align="right">
            {e.amount}
          </Text>
          <View style={styles.remove} />
        </View>
      ) : null}
      {lines.map((line, index) => (
        <LineRow
          key={line.id}
          line={line}
          position={index + 1}
          roomy={roomy}
          amountWidth={amountWidth}
          showExempt={showExempt}
          canRemove={lines.length > 1}
          problems={findings.filter((finding) => finding.line === index)}
          onChange={(change) => update(index, change)}
          onRemove={() => onChange(lines.filter((_, position) => position !== index))}
        />
      ))}
      <View style={styles.actions}>
        <Button
          small
          kind="secondary"
          icon="plus"
          label={e.addLine}
          disabled={full}
          onPress={() => onChange([...lines, emptyLine()])}
        />
        <Button
          small
          kind="ghost"
          icon="package"
          label={e.savedItems}
          disabled={kept.length >= LIMITS.lines}
          onPress={() => setPicking(true)}
        />
      </View>
      {full ? (
        <Text variant="small" tone="muted" live>
          {e.fullOfLines(LIMITS.lines)}
        </Text>
      ) : null}
      {picking ? (
        <ItemPicker
          currency={currency}
          onClose={() => setPicking(false)}
          onPick={(item) =>
            insert({
              ...emptyLine(),
              description: item.description,
              price: centsToInput(convert(item.unitPriceCents, item.currency, currency, usdRate)),
              exempt: item.taxCategory === "exempt",
            })
          }
        />
      ) : null}
    </View>
  );
}

function LineRow({
  line,
  position,
  roomy,
  amountWidth,
  showExempt,
  canRemove,
  problems,
  onChange,
  onRemove,
}: {
  line: LineForm;
  position: number;
  roomy: boolean;
  amountWidth: number;
  showExempt: boolean;
  canRemove: boolean;
  problems: readonly Finding[];
  onChange: (change: Partial<LineForm>) => void;
  onRemove: () => void;
}) {
  const { t, locale } = useI18n();
  const e = t.editor;
  const name = (field: string) => `${field}, ${e.line(position)}`;
  const { quantityMilli, unitPriceCents } = toLine(line);
  const has = (code: Finding["code"]) => problems.some((problem) => problem.code === code);
  const description = (
    <BareInput
      aria-label={name(e.description)}
      placeholder={e.description}
      value={line.description}
      onChangeText={(text) => onChange({ description: text })}
      invalid={has("lineDescription") || has("unprintable")}
      multiline
      growing
      numberOfLines={1}
      maxLength={LIMITS.description}
    />
  );
  const quantity = (
    <BareInput
      aria-label={name(e.quantity)}
      value={line.quantity}
      onChangeText={(text) => onChange({ quantity: text })}
      invalid={isInvalid.quantity(line.quantity) || has("lineQuantity")}
      inputMode="decimal"
      align="right"
      selectTextOnFocus
    />
  );
  const price = (
    <BareInput
      aria-label={name(e.unitPrice)}
      placeholder="0.00"
      value={line.price}
      onChangeText={(text) => onChange({ price: text })}
      invalid={isInvalid.price(line.price) || isInvalid.amount(line) || has("linePrice")}
      inputMode="decimal"
      align="right"
      selectTextOnFocus
    />
  );
  const amount = (
    <Text variant="strong" align="right" lines={1}>
      {formatAmount(lineTotal(quantityMilli, unitPriceCents), locale)}
    </Text>
  );
  const remove = canRemove ? (
    <IconButton icon="x" label={e.removeLine(position)} onPress={onRemove} />
  ) : null;
  const exempt = showExempt ? (
    <Checkbox
      label={e.exempt}
      checked={line.exempt}
      onChange={(checked) => onChange({ exempt: checked })}
    >
      <Text variant="small" tone="muted">
        {e.exempt}
      </Text>
    </Checkbox>
  ) : null;
  if (roomy) {
    return (
      <View style={styles.line}>
        <View style={styles.row}>
          <View style={styles.description}>{description}</View>
          <View style={styles.quantity}>{quantity}</View>
          <View style={styles.price}>{price}</View>
          <View style={[{ width: amountWidth }, styles.centred]}>{amount}</View>
          <View style={styles.remove}>{remove}</View>
        </View>
        {exempt}
      </View>
    );
  }
  return (
    <View style={[styles.line, styles.card]}>
      <View style={styles.row}>
        <View style={styles.description}>{description}</View>
        {remove}
      </View>
      <View>
        <View style={styles.row} aria-hidden>
          <Text variant="label" tone="muted" style={styles.quantity} align="right">
            {e.quantity}
          </Text>
          <View style={styles.times} />
          <Text variant="label" tone="muted" style={styles.description} align="right">
            {e.unitPrice}
          </Text>
          <Text variant="label" tone="muted" style={{ width: amountWidth }} align="right">
            {e.amount}
          </Text>
        </View>
        <View style={styles.row}>
          <View style={styles.quantity}>{quantity}</View>
          <View style={[styles.centred, styles.times]}>
            <Text tone="faint">×</Text>
          </View>
          <View style={styles.description}>{price}</View>
          <View style={[{ width: amountWidth }, styles.centred]}>{amount}</View>
        </View>
      </View>
      {exempt}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.md },
  row: { flexDirection: "row", alignItems: "flex-start", gap: space.sm },
  line: { gap: space.sm },
  card: { paddingBottom: space.md, borderBottomWidth: 1, borderBottomColor: color.line },
  centred: { minHeight: 44, justifyContent: "center" },
  description: { flex: 1, minWidth: 0 },
  quantity: { width: COLUMNS.quantity },
  price: { width: COLUMNS.price },
  remove: { width: COLUMNS.remove },
  times: { width: 12, alignItems: "center" },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
});
