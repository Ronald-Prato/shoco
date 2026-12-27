import { useState } from "react";
import { api } from "@convex/_generated/api";
import type { Doc } from "@convex/_generated/dataModel";
import type { Currency } from "@shared/invoice/model";
import { formatCode, type ItemKind } from "@shared/items";
import { LIMITS } from "@shared/limits";
import { centsToInput, parseMoney, tidy } from "@shared/money";
import { useCompany } from "@/features/company/CompanyContext";
import { useTextError } from "@/features/company/useTextError";
import { useI18n } from "@/i18n";
import { focusFirstError } from "@/lib/fields";
import { useTask } from "@/lib/hooks";
import { useMutation } from "@/lib/online";
import { useSyncedForm } from "@/lib/useSyncedForm";
import { Button } from "@/ui/Button";
import { Checkbox, OptionCard, RadioGroup, Segmented } from "@/ui/Choice";
import { ConflictNotice } from "@/ui/ConflictNotice";
import { Dialog } from "@/ui/Dialog";
import { TextField } from "@/ui/Field";
import { StyleSheet, View } from "@/ui/primitives";
import { Text } from "@/ui/Text";
import { font, space } from "@/ui/theme";
import { KindTile } from "./KindTile";

const KINDS: readonly ItemKind[] = ["product", "service"];

type ItemForm = {
  kind: ItemKind;
  description: string;
  price: string;
  currency: Currency;
  exempt: boolean;
};

const toItem = ({ price, exempt, ...rest }: ItemForm) => ({
  ...rest,
  unitPriceCents: parseMoney(price) ?? 0,
  taxCategory: exempt ? ("exempt" as const) : ("taxable" as const),
});

/** Mounted while it is open. */
export function ItemDialog({
  item,
  initialKind = "product",
  onClose,
}: {
  /** Absent for a new one. */
  item?: Doc<"items">;
  /** Of a new one. */
  initialKind?: ItemKind;
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const { tax, invoicing, nextItem } = useCompany();
  const create = useMutation(api.items.create);
  const update = useMutation(api.items.update);
  const form = useSyncedForm<ItemForm>({
    kind: item?.kind ?? initialKind,
    description: item?.description ?? "",
    price: item ? centsToInput(item.unitPriceCents, locale) : "",
    currency: item?.currency ?? invoicing.currency,
    exempt: item?.taxCategory === "exempt",
  });
  const { value, set } = form;
  const { kind, description, price, currency, exempt } = value;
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
      title={(item ? t.items.edit : t.items.newOf)[kind]}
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
            kind: { label: t.items.kind, options: t.items.kinds },
            description: t.items.description,
            price: t.items.price,
            currency: t.editor.currency,
            exempt: { label: t.editor.exempt },
          }}
        />
      ) : null}
      <RadioGroup label={t.items.kind} style={styles.kinds}>
        {KINDS.map((option) => (
          <OptionCard
            key={option}
            label={t.items.kinds[option]}
            selected={option === kind}
            onPress={() => set("kind")(option)}
          >
            <KindTile kind={option} />
            <View>
              <Text variant="strong">{t.items.kinds[option]}</Text>
              <Text variant="small" tone="muted">
                {t.items.kindHints[option]}
              </Text>
            </View>
          </OptionCard>
        ))}
      </RadioGroup>
      <View style={styles.code}>
        <Text variant="label">{t.items.code}</Text>
        <Text style={styles.number}>{formatCode(item?.code ?? nextItem)}</Text>
        {item ? null : (
          <Text variant="small" tone="faint">
            {t.items.codeHint}
          </Text>
        )}
      </View>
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

const styles = StyleSheet.create({
  kinds: { flexDirection: "row", gap: space.md },
  code: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: space.sm },
  number: { fontFamily: font.monoBold, fontSize: 17, lineHeight: 24 },
});
