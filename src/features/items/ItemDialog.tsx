import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import type { Doc } from "@convex/_generated/dataModel";
import { LIMITS } from "@shared/limits";
import { centsToInput, parseMoney } from "@shared/money";
import { useCompany } from "@/features/company/CompanyContext";
import { useI18n } from "@/i18n";
import { useTask } from "@/lib/hooks";
import { Button } from "@/ui/Button";
import { Checkbox, Segmented } from "@/ui/Choice";
import { Dialog } from "@/ui/Dialog";
import { TextField } from "@/ui/Field";

/** Mounted while it is open. */
export function ItemDialog({ item, onClose }: { item?: Doc<"items">; onClose: () => void }) {
  const { t } = useI18n();
  const { tax, invoicing } = useCompany();
  const save = useMutation(api.items.save);
  const [description, setDescription] = useState(item?.description ?? "");
  const [price, setPrice] = useState(item ? centsToInput(item.unitPriceCents) : "");
  const [currency, setCurrency] = useState(item?.currency ?? invoicing.currency);
  const [exempt, setExempt] = useState(item?.taxCategory === "exempt");
  const [attempted, setAttempted] = useState(false);
  const unitPriceCents = parseMoney(price);
  const [submit, busy] = useTask(async () => {
    setAttempted(true);
    if (!description.trim() || unitPriceCents === null) return;
    await save({
      id: item?._id,
      description,
      unitPriceCents,
      currency,
      taxCategory: exempt ? "exempt" : "taxable",
    });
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
        onChangeText={setDescription}
        error={attempted && !description.trim() ? t.common.required : undefined}
        multiline
        autoFocus={!item}
        maxLength={LIMITS.description}
      />
      <TextField
        label={t.items.price}
        prefix={currency}
        value={price}
        onChangeText={setPrice}
        error={attempted && unitPriceCents === null ? t.payment.invalid : undefined}
        hint={t.items.priceHint}
        inputMode="decimal"
        placeholder="0.00"
        onSubmitEditing={submit}
      />
      <Segmented
        label={t.editor.currency}
        value={currency}
        onChange={setCurrency}
        options={[
          { value: "AWG", label: "AWG" },
          { value: "USD", label: "USD" },
        ]}
      />
      {tax.regime === "standard" ? (
        <Checkbox label={t.editor.exempt} checked={exempt} onChange={setExempt} />
      ) : null}
    </Dialog>
  );
}
