import type { FunctionArgs, FunctionReturnType } from "convex/server";
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "@/ui/primitives";
import { api } from "@convex/_generated/api";
import { formatDate } from "@shared/dates";
import { dueDateFrom } from "@shared/invoice/compliance";
import { formatNumber } from "@shared/invoice/totals";
import { formatMoney } from "@shared/money";
import { useCompany } from "@/features/company/CompanyContext";
import { useI18n } from "@/i18n";
import { useTask, useToday } from "@/lib/hooks";
import { newKey } from "@/lib/key";
import { useMutation, useRequireConnection } from "@/lib/online";
import { ConfirmDialog } from "@/ui/Dialog";
import { Text } from "@/ui/Text";
import { space } from "@/ui/theme";
import { useToast } from "@/ui/Toast";

type Props = {
  invoice: NonNullable<FunctionReturnType<typeof api.invoices.get>>;
  /** Typed, and not recorded yet. */
  payment?: FunctionArgs<typeof api.invoices.replace>["payment"];
  /** Closes it without changing anything. */
  onClose: () => void;
  onDone: () => void;
};

/** Says everything that correcting an issued invoice does, and does it all at once. */
export function ReplaceDialog({ invoice, payment, onClose, onDone }: Props) {
  const { t, locale } = useI18n();
  const r = t.replace;
  const router = useRouter();
  const { notify } = useToast();
  const today = useToday();
  const company = useCompany();
  // What the person agrees to. If it changes meanwhile, they have to look again.
  const [reviewed] = useState(() => {
    const { invoicing, nextCredit, nextInvoice, issuer, branding, logoId } = company;
    return {
      creditNumber: formatNumber(invoicing.creditPrefix, nextCredit),
      number: formatNumber(invoicing.prefix, nextInvoice),
      issuer,
      branding,
      logoId,
      footer: invoicing.footer,
    };
  });
  const requireConnection = useRequireConnection();
  const replace = useMutation(api.invoices.replace);
  const [keys] = useState(() => ({ creditKey: newKey(), invoiceKey: newKey() }));
  const number = invoice.number ?? "";
  const money = (cents: number) => formatMoney(cents, invoice.currency, locale);
  // Both follow what other windows record while this is open.
  const days = [invoice.firstPaidOn, payment?.date].filter((day) => typeof day === "string");
  const paidOn = days.sort()[0] ?? "";
  const paidCents = invoice.paidCents + (payment?.amountCents ?? 0);
  const [confirm, busy] = useTask(async () => {
    await requireConnection();
    const expected = { paidOn, paidCents };
    const args = { id: invoice._id, ...keys, payment, expected, reviewed };
    const { id } = await replace(args).catch((error: unknown) => {
      onClose();
      throw error;
    });
    onDone();
    notify(r.done(number));
    router.push({ pathname: "/invoices/[id]", params: { id, issued: "1" } });
  });
  const steps = [
    r.credit(reviewed.creditNumber, number, money(invoice.totalCents)),
    r.invoice(reviewed.number, paidOn < today ? formatDate(paidOn, locale) : null),
    r.paid(money(paidCents)),
  ];
  const { dueDate } = invoice;
  if (dueDate && dueDateFrom(today, dueDate) !== dueDate) {
    steps.push(r.due(formatDate(today, locale), formatDate(dueDate, locale)));
  }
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
            <Text variant="strong" tone="accent">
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
