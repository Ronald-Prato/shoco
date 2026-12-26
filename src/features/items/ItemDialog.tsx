import { useState } from "react";
import { api } from "@convex/_generated/api";
import type { Doc } from "@convex/_generated/dataModel";
import type { Currency } from "@shared/invoice/model";
import { LIMITS } from "@shared/limits";
import { centsToInput, parseMoney, tidy } from "@shared/money";
import { useCompany } from "@/features/company/CompanyContext";
import { useTextError } from "@/features/company/useTextError";
import { useI18n } from "@/i18n";
import { focusFirstError } from "@/lib/browser";
import { useTask } from "@/lib/hooks";
import { useMutation } from "@/lib/online";
import { useSyncedForm } from "@/lib/useSyncedForm";
import { Button } from "@/ui/Button";
import { Checkbox, Segmented } from "@/ui/Choice";
import { ConflictNotice } from "@/ui/ConflictNotice";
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
  const { t, locale } = useI18n();
  const { tax, invoicing } = useCompany();
  const create = useMutation(api.items.create);
  const update = useMutation(api.items.update);
  const form = useSyncedForm({
    description: item?.description ?? "",
    price: item ? centsToInput(item.unitPriceCents, locale) : "",
    currency: item?.currency ?? invoicing.currency,
    exempt: item?.taxCategory === "exempt",
  });
  const { value, set } = form;
  const { description, price, currency, exempt } = value;
  const unprintable = useTextError()(description);
  const [attempted, setAttempted] = useState(false);
  const unitPriceCents = parseMoney(price);
  const [submit, busy] = useTask(async () => {
    setAttempted(true);
    if (!description.trim() || unprintable || unitPriceCents === null) {
      focusFirstError();
      return;
    }
    if (item) {
      await form.send(({ before, after }) =>
        update({ id: item._id, before: toItem(before), after: toItem(after) }),
      );
    } else await create({ item: toItem(value) });
    onClose();
  });
  const conflict = form.conflicts.length > 0;
  return (
    <Dialog
      visible
      title={item ? t.items.edit : t.items.new}
      onClose={onClose}
      busy={busy}
      actions={
        <>
          <Button kind="secondary" label={t.common.cancel} onPress={onClose} disabled={busy} />
          <Button label={t.common.save} onPress={submit} loading={busy} disabled={conflict} />
        </>
      }
    >
      {conflict ? (
        <ConflictNotice
          form={form}
          names={{
            description: t.items.description,
            price: t.items.price,
            currency: t.editor.currency,
            exempt: { label: t.editor.exempt },
          }}
        />
      ) : null}
      <TextField
        label={t.items.description}
        value={description}
        onChangeText={set("description")}
        error={attempted && !description.trim() ? t.common.required : unprintable}
        multiline
        autoFocus={!item}
        maxLength={LIMITS.description}
      />
      <TextField
        label={t.items.price}
        prefix={currency}
        value={price}
        onChangeText={set("price")}
        onBlur={() =>
          form.setValue((typed) => ({
            ...typed,
            price: tidy(typed.price, parseMoney, (cents) => centsToInput(cents, locale)),
          }))
        }
        error={attempted && unitPriceCents === null ? t.payment.invalid : undefined}
        hint={t.items.priceHint}
        inputMode="decimal"
        placeholder={centsToInput(0, locale)}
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
