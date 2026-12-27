import { useId, useState } from "react";
import { StyleSheet, View } from "@/ui/primitives";
import type { Currency } from "@shared/invoice/model";
import { LIMITS } from "@shared/limits";
import { centsToInput, convert, formatAmount, lineTotal, type NumberLocale } from "@shared/money";
import { useCompany } from "@/features/company/CompanyContext";
import { useI18n } from "@/i18n";
import { Button, IconButton } from "@/ui/Button";
import { Checkbox } from "@/ui/Choice";
import { BareInput } from "@/ui/Field";
import { Text } from "@/ui/Text";
import { color, space } from "@/ui/theme";
import { emptyLine, type LineForm, tidyLine, toLine } from "./form";
import { ItemPicker } from "./Pickers";
import { controlId, type Problem, type ProblemField } from "./problems";

type Props = {
  lines: LineForm[];
  /** That the numbers are typed in. */
  locale: NumberLocale;
  /** Takes a function, so leaving a field never undoes what was typed in another. */
  onChange: (update: (lines: LineForm[]) => LineForm[]) => void;
  /** To show next to the fields. */
  problems: readonly Problem[];
  /** Offers to exempt each line from the turnover taxes. */
  showExempt: boolean;
  currency: Currency;
  /** Of the form, in pixels. */
  width: number;
};

/** Of the widest digit in the "strong" text. */
const DIGIT_WIDTH = 9;
/** Around the text of an input. */
const PADDING = 2 * space.md + 6;
/** The least that the inputs take. They grow with what is typed. */
const COLUMNS = { quantity: 76, price: 124, remove: 40, times: 12 };
/** With less than this for the description, a line takes two rows. */
const DESCRIPTION_WIDTH = 180;

export function LinesEditor(props: Props) {
  const { lines, locale, onChange, problems, showExempt, currency, width } = props;
  const { t } = useI18n();
  const e = t.editor;
  const { usdRate } = useCompany().invoicing;
  const [picking, setPicking] = useState(false);
  // Every row gives a column the room that its longest text needs.
  const roomFor = (texts: string[], least: number) =>
    Math.max(least, Math.max(...texts.map(({ length }) => length)) * DIGIT_WIDTH + PADDING);
  const quantityWidth = roomFor(
    lines.map((line) => line.quantity.slice(0, 12)),
    COLUMNS.quantity,
  );
  const priceWidth = roomFor(
    lines.map((line) => line.price.slice(0, 14)),
    COLUMNS.price,
  );
  const longest = Math.max(
    ...lines.map((line) => {
      const { quantityMilli, unitPriceCents } = toLine(line, locale);
      return formatAmount(lineTotal(quantityMilli, unitPriceCents), locale).length;
    }),
  );
  const amountWidth = Math.max(88, longest * DIGIT_WIDTH);
  const taken = quantityWidth + priceWidth + amountWidth + COLUMNS.remove + 4 * space.sm;
  const roomy = width - taken >= DESCRIPTION_WIDTH;
  const columns: Columns = {
    roomy,
    quantity: { width: quantityWidth },
    price: { width: priceWidth },
    amount: { width: amountWidth },
    // On a phone, a long amount goes below its quantity and price.
    stacked: quantityWidth + priceWidth + amountWidth + COLUMNS.times + 3 * space.sm > width,
  };
  const update = (id: string, change: (line: LineForm) => LineForm) =>
    onChange((before) => before.map((line) => (line.id === id ? change(line) : line)));
  // A picked item completes a last line that says nothing yet, except maybe how many.
  const last = lines.at(-1);
  const started = last && !last.description && !last.price ? last : null;
  const kept = started ? lines.slice(0, -1) : lines;
  const full = lines.length >= LIMITS.lines;
  const insert = (line: LineForm) => {
    if (kept.length < LIMITS.lines) onChange(() => [...kept, line]);
  };
  return (
    <View style={styles.stack}>
      {roomy ? (
        <View style={styles.row} aria-hidden>
          <Text variant="label" tone="muted" style={styles.description}>
            {e.description}
          </Text>
          <Text variant="label" tone="muted" style={columns.quantity} align="right">
            {e.quantity}
          </Text>
          <Text variant="label" tone="muted" style={columns.price} align="right">
            {e.unitPrice}
          </Text>
          <Text variant="label" tone="muted" style={columns.amount} align="right">
            {e.amount}
          </Text>
          <View style={styles.remove} />
        </View>
      ) : null}
      {lines.map((line, index) => (
        <LineRow
          key={line.id}
          line={line}
          locale={locale}
          position={index + 1}
          columns={columns}
          showExempt={showExempt}
          canRemove={lines.length > 1}
          problems={problems.filter((problem) => problem.line === index)}
          onChange={(change) => update(line.id, change)}
          onRemove={() => onChange((before) => before.filter(({ id }) => id !== line.id))}
        />
      ))}
      <View style={styles.actions}>
        <Button
          small
          kind="secondary"
          icon="plus"
          label={e.addLine}
          disabled={full}
          onPress={() => onChange((before) => [...before, emptyLine()])}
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
              ...(started?.quantity.trim() ? { quantity: started.quantity } : {}),
              description: item.description,
              price: centsToInput(
                convert(item.unitPriceCents, item.currency, currency, usdRate),
                locale,
              ),
              exempt: item.taxCategory === "exempt",
            })
          }
        />
      ) : null}
    </View>
  );
}

type Columns = {
  /** Everything fits in one row. */
  roomy: boolean;
  stacked: boolean;
} & Record<"quantity" | "price" | "amount", { width: number }>;

function LineRow({
  line,
  locale,
  position,
  columns,
  showExempt,
  canRemove,
  problems,
  onChange,
  onRemove,
}: {
  line: LineForm;
  locale: NumberLocale;
  position: number;
  columns: Columns;
  showExempt: boolean;
  canRemove: boolean;
  problems: readonly Problem[];
  onChange: (change: (line: LineForm) => LineForm) => void;
  onRemove: () => void;
}) {
  const { t } = useI18n();
  const e = t.editor;
  const messageId = useId();
  const name = (field: string) => `${field}, ${e.line(position)}`;
  const { quantityMilli, unitPriceCents } = toLine(line, locale);
  // On leaving a number, it shows how it was read: 1.000 may be one or a thousand.
  const onBlur = () => onChange((before) => tidyLine(before, locale));
  const set = (change: Partial<LineForm>) => onChange((before) => ({ ...before, ...change }));
  const at = (field: ProblemField) => ({
    id: controlId(field, position - 1),
    invalid: problems.some((problem) => problem.field === field),
    "aria-describedby": problems.length > 0 ? messageId : undefined,
  });
  const description = (
    <BareInput
      aria-label={name(e.description)}
      placeholder={e.description}
      value={line.description}
      onChangeText={(text) => set({ description: text })}
      {...at("description")}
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
      onChangeText={(text) => set({ quantity: text })}
      onBlur={onBlur}
      {...at("quantity")}
      inputMode="decimal"
      align="right"
      selectTextOnFocus
    />
  );
  const price = (
    <BareInput
      aria-label={name(e.unitPrice)}
      placeholder={centsToInput(0, locale)}
      value={line.price}
      onChangeText={(text) => set({ price: text })}
      onBlur={onBlur}
      {...at("unitPrice")}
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
      onChange={(checked) => set({ exempt: checked })}
    >
      <Text variant="small" tone="muted">
        {e.exempt}
      </Text>
    </Checkbox>
  ) : null;
  const message =
    problems.length > 0 ? (
      <Text variant="small" tone="danger" id={messageId} live>
        {problems.map(({ text }) => text).join(" · ")}
      </Text>
    ) : null;
  if (columns.roomy) {
    return (
      <View style={styles.line}>
        <View style={styles.row}>
          <View style={styles.description}>{description}</View>
          <View style={columns.quantity}>{quantity}</View>
          <View style={columns.price}>{price}</View>
          <View style={[columns.amount, styles.centred]}>{amount}</View>
          <View style={styles.remove}>{remove}</View>
        </View>
        {message}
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
          <Text variant="label" tone="muted" style={columns.quantity} align="right">
            {e.quantity}
          </Text>
          <View style={styles.times} />
          <Text variant="label" tone="muted" style={styles.description} align="right">
            {e.unitPrice}
          </Text>
          {columns.stacked ? null : (
            <Text variant="label" tone="muted" style={columns.amount} align="right">
              {e.amount}
            </Text>
          )}
        </View>
        <View style={styles.row}>
          <View style={columns.quantity}>{quantity}</View>
          <View style={[styles.centred, styles.times]}>
            <Text tone="faint">×</Text>
          </View>
          <View style={styles.description}>{price}</View>
          {columns.stacked ? null : <View style={[columns.amount, styles.centred]}>{amount}</View>}
        </View>
      </View>
      {columns.stacked ? (
        <View style={styles.below}>
          <Text variant="label" tone="muted">
            {e.amount}
          </Text>
          {amount}
        </View>
      ) : null}
      {message}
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
  remove: { width: COLUMNS.remove },
  times: { width: COLUMNS.times, alignItems: "center" },
  below: { flexDirection: "row", justifyContent: "space-between", gap: space.sm },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
});
