/** Every receipt as tables, for a spreadsheet. */
import { formatMonth, monthOf, timeInAruba, todayInAruba } from "../dates";
import { awgRateOf, type PaymentMethod } from "../invoice/model";
import { lineTotal, type NumberLocale, QUANTITY_SCALE, toAwg } from "../money";
import type { Sheet, SheetRow } from "../xlsx";
import type { SoldReceipt } from "./sales";

export type HistoryReceipt = SoldReceipt & { number: string };

export type HistoryTexts = {
  receipts: string;
  lines: string;
  months: string;
  number: string;
  date: string;
  customer: string;
  method: string;
  currency: string;
  total: string;
  totalAwg: string;
  status: string;
  valid: string;
  voided: string;
  sold: string;
  product: string;
  quantity: string;
  price: string;
  amount: string;
  month: string;
  count: string;
  average: string;
  methods: Record<PaymentMethod, string>;
};

const units = (cents: number) => cents / 100;

/** One row per receipt first, then what was sold in each, and then the months. */
export function historySheets(
  receipts: readonly HistoryReceipt[],
  t: HistoryTexts,
  locale: NumberLocale,
): [receipts: Sheet, lines: Sheet, months: Sheet] {
  const rows: SheetRow[] = [];
  const sold: SheetRow[] = [];
  const months = new Map<string, { cents: number; count: number }>();
  for (const receipt of receipts) {
    const { number, issuedAt, customer = "", method, currency, lines, totalCents } = receipt;
    const day = todayInAruba(issuedAt);
    const when = `${day} ${timeInAruba(issuedAt)}`;
    const voided = receipt.voidedAt !== undefined;
    const status = voided ? t.voided : t.valid;
    // A void receipt is there, but whoever adds up the column does not count it.
    const awgCents = voided ? 0 : toAwg(totalCents, awgRateOf(currency));
    rows.push([
      number,
      when,
      customer,
      t.methods[method],
      currency,
      units(totalCents),
      units(awgCents),
      status,
      lines.map(({ description }) => description).join("; "),
    ]);
    for (const { description, quantityMilli, unitPriceCents } of lines) {
      const amount = units(lineTotal(quantityMilli, unitPriceCents));
      const quantity = quantityMilli / QUANTITY_SCALE;
      sold.push([
        number,
        when,
        description,
        quantity,
        units(unitPriceCents),
        amount,
        currency,
        status,
      ]);
    }
    const month = months.get(monthOf(day)) ?? { cents: 0, count: 0 };
    if (!voided) {
      months.set(monthOf(day), { cents: month.cents + awgCents, count: month.count + 1 });
    }
  }
  return [
    {
      name: t.receipts,
      columns: [
        { title: t.number, width: 12 },
        { title: t.date, width: 18, format: "time" },
        { title: t.customer, width: 24 },
        { title: t.method, width: 16 },
        { title: t.currency, width: 10 },
        { title: t.total, width: 13, format: "money" },
        { title: t.totalAwg, width: 16, format: "money" },
        { title: t.status, width: 11 },
        { title: t.sold, width: 56 },
      ],
      rows,
    },
    {
      name: t.lines,
      columns: [
        { title: t.number, width: 12 },
        { title: t.date, width: 18, format: "time" },
        { title: t.product, width: 40 },
        { title: t.quantity, width: 11 },
        { title: t.price, width: 13, format: "money" },
        { title: t.amount, width: 13, format: "money" },
        { title: t.currency, width: 10 },
        { title: t.status, width: 11 },
      ],
      rows: sold,
    },
    {
      name: t.months,
      columns: [
        { title: t.month, width: 14 },
        { title: t.count, width: 12 },
        { title: t.totalAwg, width: 18, format: "money" },
        { title: t.average, width: 22, format: "money" },
      ],
      rows: [...months].map(([month, { cents, count }]) => [
        formatMonth(month, locale),
        count,
        units(cents),
        units(Math.round(cents / count)),
      ]),
    },
  ];
}
