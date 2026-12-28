import { useState } from "react";
import { Pressable, StyleSheet, TextInput, type TextInputProps, View } from "@/ui/primitives";
import { LIMITS } from "@shared/limits";
import { formatAmount, type NumberLocale } from "@shared/money";
import type { LineField } from "@shared/receipt/fields";
import { useI18n } from "@/i18n";
import { focusField } from "@/lib/fields";
import { Icon } from "@/ui/Icon";
import { fade, press, useIsPresent } from "@/ui/motion";
import { shimmer } from "@/ui/shimmer";
import { Text } from "@/ui/Text";
import { color, font, space } from "@/ui/theme";
import { amountOf, type LineForm, tidyLine } from "./form";

/** A blank to fill in on the paper. */
export function Blank({
  invalid,
  changing = false,
  style,
  onLeave,
  ...input
}: TextInputProps & {
  invalid: boolean;
  /** A voice note is about to write here. */
  changing?: boolean;
  onLeave?: () => void;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      placeholderTextColor={color.faint}
      autoComplete="off"
      {...input}
      aria-invalid={invalid}
      aria-busy={changing}
      onFocus={() => setFocused(true)}
      onBlur={() => {
        setFocused(false);
        onLeave?.();
      }}
      style={[
        styles.blank,
        focused && styles.focused,
        invalid && styles.invalid,
        changing && shimmer,
        style,
      ]}
    />
  );
}

export const priceId = (line: LineForm) => `price-${line.id}`;

/** One thing sold: what it is, and under it how many, at what price and how much. */
export function PaperLine({
  line,
  locale,
  position,
  errors,
  changing,
  autoFocus,
  onChange,
  onRemove,
  onNext,
}: {
  line: LineForm;
  /** That the numbers are typed in. */
  locale: NumberLocale;
  /** From one. */
  position: number;
  errors: readonly LineField[];
  /** What a voice note is about to write. */
  changing: readonly LineField[];
  autoFocus: boolean;
  onChange: (change: Partial<LineForm>) => void;
  /** Absent for the only line. */
  onRemove?: () => void;
  /** Enter in the last blank. */
  onNext: () => void;
}) {
  const { t } = useI18n();
  const r = t.receipts;
  const amount = amountOf(line, locale);
  // On leaving a number, it shows how it was read: 1.000 may be one or a thousand.
  const { quantity, price } = tidyLine(line, locale);
  const tidyQuantity = () => quantity !== line.quantity && onChange({ quantity });
  const tidyPrice = () => price !== line.price && onChange({ price });
  // While it closes, the next line already has its number.
  const here = useIsPresent();
  const label = (name: string) => (here ? `${name}, ${t.editor.line(position)}` : undefined);
  const wrong = (field: LineField) => here && errors.includes(field);
  return (
    <View style={styles.line}>
      <View style={styles.row}>
        <Blank
          aria-label={label(r.description)}
          placeholder={r.descriptionPlaceholder}
          value={line.description}
          onChangeText={(description) => onChange({ description })}
          onSubmitEditing={() => focusField(priceId(line))}
          submitBehavior="submit"
          invalid={wrong("description")}
          changing={changing.includes("description")}
          maxLength={LIMITS.description}
          autoFocus={autoFocus}
          style={styles.description}
        />
        {onRemove ? (
          <Pressable
            {...press("icon")}
            role="button"
            aria-label={here ? t.editor.removeLine(position) : undefined}
            onPress={onRemove}
            hitSlop={8}
            style={styles.remove}
          >
            <Icon name="x" size={16} tint={color.muted} />
          </Pressable>
        ) : null}
      </View>
      <View style={styles.row}>
        <Blank
          aria-label={label(r.quantity)}
          value={line.quantity}
          onChangeText={(quantity) => onChange({ quantity })}
          onLeave={tidyQuantity}
          invalid={wrong("quantity")}
          changing={changing.includes("quantity")}
          inputMode="decimal"
          selectTextOnFocus
          style={styles.quantity}
        />
        <Text style={styles.mono}>x</Text>
        <Blank
          id={priceId(line)}
          aria-label={label(r.price)}
          placeholder={formatAmount(0, locale)}
          value={line.price}
          onChangeText={(price) => onChange({ price })}
          onLeave={tidyPrice}
          onSubmitEditing={onNext}
          submitBehavior="submit"
          invalid={wrong("price")}
          changing={changing.includes("price")}
          inputMode="decimal"
          style={styles.price}
        />
        <Text style={[styles.mono, styles.amount]} lines={1}>
          {amount === null ? "-" : formatAmount(amount, locale)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { gap: space.xs, paddingBottom: space.lg },
  row: { flexDirection: "row", alignItems: "center", gap: space.sm },
  mono: { fontFamily: font.monoRegular, fontSize: 15 },
  amount: { flex: 1, textAlign: "right" },
  blank: {
    minWidth: 0,
    height: 38,
    paddingHorizontal: 6,
    // Smaller than 16 and phones zoom in when it gets the focus.
    fontFamily: font.monoRegular,
    fontSize: 16,
    color: color.ink,
    borderBottomWidth: 1,
    borderStyle: "dashed",
    borderColor: color.outline,
    outlineStyle: "none" as never,
    ...fade,
  },
  focused: { borderStyle: "solid", borderColor: color.accent, backgroundColor: color.accentSoft },
  invalid: { borderStyle: "solid", borderColor: color.danger, backgroundColor: color.dangerSoft },
  description: { flex: 1 },
  quantity: { width: 58, textAlign: "center" },
  price: { width: 104, textAlign: "right" },
  remove: { width: 32, height: 38, alignItems: "center", justifyContent: "center" },
});
