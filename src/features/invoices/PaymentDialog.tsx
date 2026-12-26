import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useState } from "react";
import { View } from "react-native";
import { api } from "@convex/_generated/api";
import { formatDate, isIsoDate } from "@shared/dates";
import { misstatesAdvance } from "@shared/invoice/compliance";
import type { PaymentMethod } from "@shared/invoice/model";
import { LIMITS } from "@shared/limits";
import { centsToInput, formatMoney, parseMoney } from "@shared/money";
import { type Dictionary, type Locale, useI18n } from "@/i18n";
import { useTask, useToday, useWide } from "@/lib/hooks";
import { newKey } from "@/lib/key";
import { Button } from "@/ui/Button";
import { Segmented } from "@/ui/Choice";
import { DateField } from "@/ui/DateField";
import { Dialog } from "@/ui/Dialog";
import { Notice } from "@/ui/Feedback";
import { TextField } from "@/ui/Field";
import { Text } from "@/ui/Text";
import { space } from "@/ui/theme";
import { useToast } from "@/ui/Toast";
import { ReplaceDialog } from "./ReplaceDialog";

const METHODS: readonly PaymentMethod[] = ["bank", "cash", "card", "other"];

type Props = {
  invoice: NonNullable<FunctionReturnType<typeof api.invoices.get>>;
  /** When it was received, if the invoice says so. */
  receivedOn?: string;
  onClose: () => void;
};

/** How the invoice and the day of the first payment disagree. */
export function misstatement(
  { number, document }: Props["invoice"],
  paidOn: string,
  { replace }: Dictionary,
  locale: Locale,
): string {
  const date = formatDate(paidOn, locale);
  return document.prepaidDate
    ? replace.otherDate(number ?? "", formatDate(document.prepaidDate, locale), date)
    : replace.noDate(number ?? "", date);
}

/** Mounted while it is open, so every opening starts clean and gets its own request id. */
export function PaymentDialog({ invoice, receivedOn, onClose }: Props) {
  const { currency, balanceCents, creditedCents, firstPaidOn } = invoice;
  const { t, locale } = useI18n();
  const p = t.payment;
  const { notify } = useToast();
  const today = useToday();
  const wide = useWide();
  const record = useMutation(api.payments.record);
  // Positive: the customer owes it. Negative: the business has to return it.
  const refund = balanceCents < 0;
  const [requestId] = useState(newKey);
  const [limit] = useState(Math.abs(balanceCents));
  const [amount, setAmount] = useState(centsToInput(limit, locale));
  const [date, setDate] = useState(receivedOn ?? today);
  const [method, setMethod] = useState<PaymentMethod>("bank");
  const [reference, setReference] = useState("");
  const amountCents = parseMoney(amount);
  const error = !amountCents ? p.invalid : amountCents > limit ? p.tooMuch : undefined;
  const received =
    !error && amountCents && isIsoDate(date) && date <= today
      ? { requestId, amountCents, date, method, reference }
      : null;
  const [save, busy] = useTask(async () => {
    if (!received) return;
    await record({ ...received, invoiceId: invoice._id, kind: refund ? "refund" : "payment" });
    notify(refund ? p.refundDone : p.done);
    onClose();
  });
  // It would be the first payment, so the invoice has to agree with its date.
  const first = !refund && isIsoDate(date) && (!firstPaidOn || date < firstPaidOn);
  const misstated = first && misstatesAdvance(invoice.document, date);
  const [replacing, setReplacing] = useState(false);
  if (replacing && received) {
    return (
      <ReplaceDialog
        invoice={invoice}
        paidOn={date}
        payment={received}
        onClose={() => setReplacing(false)}
        onDone={onClose}
      />
    );
  }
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
            disabled={!received}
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
        error={date && !isIsoDate(date) ? t.findings.invalidDate : undefined}
      />
      {misstated ? (
        <Notice tone="warning">
          <Text variant="strong" live>
            {misstatement(invoice, date, t, locale)}
          </Text>
          <Text>{creditedCents > 0 ? t.replace.credited : t.replace.why}</Text>
          {creditedCents > 0 ? null : (
            <View style={{ alignSelf: "flex-start", paddingTop: space.xs }}>
              <Button
                small
                kind="secondary"
                label={t.replace.start}
                onPress={() => setReplacing(true)}
                disabled={!received}
              />
            </View>
          )}
        </Notice>
      ) : null}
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
