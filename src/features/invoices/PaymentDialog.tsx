import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { api } from "@convex/_generated/api";
import { formatDate, isIsoDate } from "@shared/dates";
import { omitsAdvance } from "@shared/invoice/compliance";
import type { PaymentMethod } from "@shared/invoice/model";
import { LIMITS } from "@shared/limits";
import { centsToInput, formatMoney, parseMoney } from "@shared/money";
import { useI18n } from "@/i18n";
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

const METHODS: readonly PaymentMethod[] = ["bank", "cash", "card", "other"];

type Props = {
  invoice: NonNullable<FunctionReturnType<typeof api.invoices.get>>;
  /** When it was received, if the invoice says so. */
  receivedOn?: string;
  /** What was received, if it was typed before correcting the invoice. */
  receivedCents?: number;
  onClose: () => void;
};

/** Mounted while it is open, so every opening starts clean and gets its own request id. */
export function PaymentDialog({ invoice, receivedOn, receivedCents, onClose }: Props) {
  const { currency, balanceCents, paidCents, creditedCents } = invoice;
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
  const [amount, setAmount] = useState(
    centsToInput(Math.min(receivedCents || limit, limit), locale),
  );
  const [date, setDate] = useState(receivedOn ?? today);
  const [method, setMethod] = useState<PaymentMethod>("bank");
  const [reference, setReference] = useState("");
  const amountCents = parseMoney(amount);
  const error = !amountCents ? p.invalid : amountCents > limit ? p.tooMuch : undefined;
  const [save, busy] = useTask(async () => {
    if (error || !amountCents) return;
    await record({
      invoiceId: invoice._id,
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
  const router = useRouter();
  const startReplacement = useMutation(api.invoices.startReplacement);
  const { issueDate, prepaidDate } = invoice.document;
  const omitted = !refund && omitsAdvance({ issueDate, prepaidDate, paidCents }, date);
  const [correct, correcting] = useTask(async () => {
    const [creditKey, invoiceKey] = [newKey(), newKey()];
    await startReplacement({ id: invoice._id, creditKey, invoiceKey, prepaidDate: date });
    onClose();
    router.push({
      pathname: "/editor/[key]",
      params: { key: creditKey, next: invoiceKey, paid: amountCents ?? undefined },
    });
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
            disabled={Boolean(error) || !isIsoDate(date) || date > today}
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
      {omitted ? (
        <Notice tone="warning">
          <Text variant="strong" live>
            {p.omitted(invoice.number ?? "", formatDate(date, locale))}
          </Text>
          <Text>{p.omittedText}</Text>
          {paidCents !== 0 ? (
            <Text>{p.omittedPaid}</Text>
          ) : creditedCents === 0 ? (
            <View style={{ alignSelf: "flex-start", paddingTop: space.xs }}>
              <Button
                small
                kind="secondary"
                label={p.correct}
                onPress={correct}
                loading={correcting}
              />
            </View>
          ) : null}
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
