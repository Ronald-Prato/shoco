import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import type { Doc } from "@convex/_generated/dataModel";
import type { Currency } from "@shared/invoice/model";
import { LIMITS } from "@shared/limits";
import { centsToInput, parseMoney } from "@shared/money";
import { useCompany } from "@/features/company/CompanyContext";
import { useI18n } from "@/i18n";
import { useTask } from "@/lib/hooks";
import { useSyncedForm } from "@/lib/useSyncedForm";
import { Button } from "@/ui/Button";
import { Checkbox, Segmented } from "@/ui/Choice";
import { Dialog } from "@/ui/Dialog";
import { TextField } from "@/ui/Field";

type ItemForm = { description: string; price: string; currency: Currency; exempt: boolean };

const toItem = ({ price, exempt, ...rest }: ItemForm) => ({
  ...rest,
  unitPriceCents: parseMoney(price) ?? 0,
  taxCategory: exempt ? ("exempt" as const) : ("taxable" as const),
});

/** Mounted while it is open. */
export function ItemDialog({ item, onClose }: { item?: Doc<"items">; onClose: () => void }) {
  const { t } = useI18n();
  const { tax, invoicing } = useCompany();
  const create = useMutation(api.items.create);
  const update = useMutation(api.items.update);
  const { value, set, baseline } = useSyncedForm({
    description: item?.description ?? "",
    price: item ? centsToInput(item.unitPriceCents) : "",
    currency: item?.currency ?? invoicing.currency,
    exempt: item?.taxCategory === "exempt",
  });
  const { description, price, currency, exempt } = value;
  const [attempted, setAttempted] = useState(false);
  const unitPriceCents = parseMoney(price);
  const [submit, busy] = useTask(async () => {
    setAttempted(true);
    if (!description.trim() || unitPriceCents === null) return;
    const after = toItem(value);
    if (item) await update({ id: item._id, before: toItem(baseline), after });
    else await create({ item: after });
    onClose();
  });
  return (
    <Dialog
      visible
      title={item ? t.items.edit : t.items.new}
      onClose={onClose}
      actions={
        <>
          <Button kind="secondary" label={t.common.cancel} onPress={onClose} />
          <Button label={t.common.save} onPress={submit} loading={busy} />
        </>
      }
    >
      <TextField
        label={t.items.description}
        value={description}
        onChangeText={set("description")}
        error={attempted && !description.trim() ? t.common.required : undefined}
        multiline
        autoFocus={!item}
        maxLength={LIMITS.description}
      />
      <TextField
        label={t.items.price}
        prefix={currency}
        value={price}
        onChangeText={set("price")}
        error={attempted && unitPriceCents === null ? t.payment.invalid : undefined}
        hint={t.items.priceHint}
        inputMode="decimal"
        placeholder="0.00"
        onSubmitEditing={submit}
      />
      <Segmented
        label={t.editor.currency}
        value={currency}
        onChange={set("currency")}
        options={[
          { value: "AWG", label: "AWG" },
          { value: "USD", label: "USD" },
        ]}
      />
      {tax.regime === "standard" ? (
        <Checkbox label={t.editor.exempt} checked={exempt} onChange={set("exempt")} />
      ) : null}
    </Dialog>
  );
}
