import { useMutation } from "convex/react";
import type { FunctionArgs, FunctionReturnType } from "convex/server";
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { api } from "@convex/_generated/api";
import { formatDate } from "@shared/dates";
import { formatNumber } from "@shared/invoice/totals";
import { formatMoney } from "@shared/money";
import { useCompany } from "@/features/company/CompanyContext";
import { useI18n } from "@/i18n";
import { useTask, useToday } from "@/lib/hooks";
import { newKey } from "@/lib/key";
import { ConfirmDialog } from "@/ui/Dialog";
import { Text } from "@/ui/Text";
import { space } from "@/ui/theme";
import { useToast } from "@/ui/Toast";

type Props = {
  invoice: NonNullable<FunctionReturnType<typeof api.invoices.get>>;
  /** The earliest payment, counting the one below. */
  paidOn: string;
  /** Typed, and not recorded yet. */
  payment?: FunctionArgs<typeof api.invoices.replace>["payment"];
  /** Closes it without changing anything. */
  onClose: () => void;
  onDone: () => void;
};

/** Says everything that correcting an issued invoice does, and does it all at once. */
export function ReplaceDialog({ invoice, paidOn, payment, onClose, onDone }: Props) {
  const { t, locale } = useI18n();
  const r = t.replace;
  const router = useRouter();
  const { notify } = useToast();
  const today = useToday();
  const { invoicing, nextCredit, nextInvoice } = useCompany();
  const replace = useMutation(api.invoices.replace);
  const [keys] = useState(() => ({ creditKey: newKey(), invoiceKey: newKey() }));
  const number = invoice.number ?? "";
  const money = (cents: number) => formatMoney(cents, invoice.currency, locale);
  const [confirm, busy] = useTask(async () => {
    const { id } = await replace({ id: invoice._id, ...keys, payment });
    onDone();
    notify(r.done(number));
    router.push({ pathname: "/invoices/[id]", params: { id, issued: "1" } });
  });
  const steps = [
    r.credit(formatNumber(invoicing.creditPrefix, nextCredit), number, money(invoice.totalCents)),
    r.invoice(
      formatNumber(invoicing.prefix, nextInvoice),
      paidOn < today ? formatDate(paidOn, locale) : null,
    ),
    r.paid(money(invoice.paidCents + (payment?.amountCents ?? 0))),
  ];
  return (
    <ConfirmDialog
      visible
      title={r.title(number)}
      confirmLabel={r.confirm}
      loading={busy}
      onClose={onClose}
      onConfirm={confirm}
    >
      <View role="list" style={{ gap: space.md }}>
        {steps.map((step, index) => (
          <View key={step} role="listitem" style={{ flexDirection: "row", gap: space.md }}>
            <Text variant="strong" tone="sea">
              {index + 1}
            </Text>
            <Text style={{ flex: 1 }}>{step}</Text>
          </View>
        ))}
      </View>
      <Text tone="muted">{r.final}</Text>
    </ConfirmDialog>
  );
}
