import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import type { Currency, PaymentMethod } from "@shared/invoice/model";
import { LIMITS } from "@shared/limits";
import { centsToInput, formatMoney, parseMoney } from "@shared/money";
import { useI18n } from "@/i18n";
import { useTask, useToday, useWide } from "@/lib/hooks";
import { newKey } from "@/lib/key";
import { Button } from "@/ui/Button";
import { Segmented } from "@/ui/Choice";
import { DateField } from "@/ui/DateField";
import { Dialog } from "@/ui/Dialog";
import { TextField } from "@/ui/Field";
import { useToast } from "@/ui/Toast";

const METHODS: readonly PaymentMethod[] = ["bank", "cash", "card", "other"];

type Props = {
  invoiceId: Id<"invoices">;
  currency: Currency;
  /** Positive: the customer owes it. Negative: the business has to return it. */
  balanceCents: number;
  /** When it was received, if the invoice says so. */
  receivedOn?: string;
  onClose: () => void;
};

/** Mounted while it is open, so every opening starts clean and gets its own request id. */
export function PaymentDialog({ invoiceId, currency, balanceCents, receivedOn, onClose }: Props) {
  const { t, locale } = useI18n();
  const p = t.payment;
  const { notify } = useToast();
  const today = useToday();
  const wide = useWide();
  const record = useMutation(api.payments.record);
  const refund = balanceCents < 0;
  const [requestId] = useState(newKey);
  const [limit] = useState(Math.abs(balanceCents));
  const [amount, setAmount] = useState(centsToInput(limit));
  const [date, setDate] = useState(receivedOn ?? today);
  const [method, setMethod] = useState<PaymentMethod>("bank");
  const [reference, setReference] = useState("");
  const amountCents = parseMoney(amount);
  const error = !amountCents ? p.invalid : amountCents > limit ? p.tooMuch : undefined;
  const [save, busy] = useTask(async () => {
    if (error || !amountCents) return;
    await record({
      invoiceId,
      requestId,
      kind: refund ? "refund" : "payment",
      amountCents,
      date,
      method,
      reference,
    });
    notify(refund ? p.refundDone : p.done);
    onClose();
  });
  const left = formatMoney(limit, currency, locale);
  return (
    <Dialog
      visible
      title={refund ? p.refundTitle : p.title}
      onClose={onClose}
      actions={
        <>
          <Button kind="secondary" label={t.common.cancel} onPress={onClose} />
          <Button
            label={refund ? p.refundTitle : p.title}
            onPress={save}
            loading={busy}
            disabled={Boolean(error) || !date || date > today}
          />
        </>
      }
    >
      <TextField
        label={p.amount}
        prefix={currency}
        value={amount}
        onChangeText={setAmount}
        inputMode="decimal"
        error={error}
        hint={refund ? p.toRefund(left) : p.left(left)}
        onSubmitEditing={save}
        autoFocus
      />
      <DateField
        label={refund ? p.refundDate : p.date}
        value={date}
        max={today}
        onChange={setDate}
      />
      <Segmented
        label={p.method}
        paired={!wide}
        value={method}
        onChange={setMethod}
        options={METHODS.map((value) => ({ value, label: p.methods[value] }))}
      />
      <TextField
        label={p.reference}
        optional={t.common.optional}
        value={reference}
        onChangeText={setReference}
        maxLength={LIMITS.reference}
      />
    </Dialog>
  );
}
