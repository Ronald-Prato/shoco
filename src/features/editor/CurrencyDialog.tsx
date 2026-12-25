import { useState } from "react";
import type { Currency } from "@shared/invoice/model";
import { useI18n } from "@/i18n";
import { Button } from "@/ui/Button";
import { Dialog } from "@/ui/Dialog";
import { TextField } from "@/ui/Field";
import { Text } from "@/ui/Text";
import { convertPrices, type EditorForm, isInvalid } from "./form";

/**
 * Asks what happens to the prices when an invoice that has some changes its currency.
 * It is settled here, so no line is ever left in doubt. Mounted while it is open.
 */
export function CurrencyDialog({
  to,
  rate: initialRate,
  onChange,
  onClose,
}: {
  to: Currency;
  rate: string;
  onChange: (update: (form: EditorForm) => EditorForm) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const e = t.editor;
  const [rate, setRate] = useState(initialRate);
  const invalid = isInvalid.rate(rate);
  const settle = (update: (form: EditorForm) => EditorForm) => {
    onChange(update);
    onClose();
  };
  return (
    <Dialog
      visible
      title={e.currencyTitle(to)}
      onClose={onClose}
      actions={
        <>
          <Button
            kind="secondary"
            label={e.keepPrices}
            onPress={() => settle((form) => ({ ...form, currency: to }))}
          />
          <Button
            label={e.convertPrices}
            disabled={invalid}
            onPress={() => settle((form) => convertPrices({ ...form, rate }, to))}
          />
        </>
      }
    >
      <Text>{e.currencyText(to)}</Text>
      <TextField
        label={e.rate}
        value={rate}
        onChangeText={setRate}
        inputMode="decimal"
        error={invalid ? e.invalidNumber : undefined}
      />
    </Dialog>
  );
}
