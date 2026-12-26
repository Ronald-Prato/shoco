import { useState } from "react";
import type { Currency } from "@shared/invoice/model";
import { parseRate, RATE_SCALE, tidy, toInput } from "@shared/money";
import { useCompany } from "@/features/company/CompanyContext";
import { useI18n } from "@/i18n";
import { Button } from "@/ui/Button";
import { Dialog } from "@/ui/Dialog";
import { TextField } from "@/ui/Field";
import { Text } from "@/ui/Text";
import { convertPrices, type EditorForm } from "./form";

/**
 * Asks what happens to the prices when an invoice that has some changes its currency.
 * It is settled here, so no line is ever left in doubt. Mounted while it is open.
 */
export function CurrencyDialog({
  to,
  onChange,
  onClose,
}: {
  to: Currency;
  onChange: (update: (form: EditorForm) => EditorForm) => void;
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const e = t.editor;
  const { invoicing } = useCompany();
  const [text, setText] = useState(toInput(invoicing.usdRate, RATE_SCALE, locale));
  const rate = parseRate(text);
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
            disabled={rate === null}
            onPress={() => rate && settle((form) => convertPrices(form, to, rate))}
          />
        </>
      }
    >
      <Text>{e.currencyText(to)}</Text>
      <TextField
        label={e.rate}
        hint={e.rateHint}
        value={text}
        onChangeText={setText}
        onBlur={() =>
          setText((typed) => tidy(typed, parseRate, (rate) => toInput(rate, RATE_SCALE, locale)))
        }
        inputMode="decimal"
        error={rate === null ? e.invalidRate : undefined}
      />
    </Dialog>
  );
}
