/** What the invoices of some days add up to, the same way as receipts. Everything is in florins. */
import { lineTotal, mulDiv, toAwg } from "../money";
import { nameKey } from "../names";
import { mergeSales, NO_SALES, type SalesSummary } from "../receipt/sales";
import type { Currency, Line, PaymentMethod, Totals } from "./model";

type Billed = { lines: readonly Line[]; totals: Totals };

export type SoldInvoice = Billed & {
  issueDate: string;
  currency: Currency;
  awgRate: number;
  client: string;
  paidCents: number;
  creditedCents: number;
  /** The credit notes that were issued for it. */
  credits: readonly Billed[];
};

/** Money that came or went. Negative for refunds. */
export type InvoicePayment = { method?: PaymentMethod; awgCents: number };

/** What each line brings in, once the discount of the document is shared among them. */
const productsOf = ({ lines, totals }: Billed, awgRate: number, sign: 1 | -1) =>
  lines.map(({ description, quantityMilli, unitPriceCents }) => {
    const { totalCents, subtotalCents } = totals;
    const full = lineTotal(quantityMilli, unitPriceCents);
    const cents = subtotalCents === 0 ? 0 : mulDiv(full, totalCents, subtotalCents);
    // The first line is the name. The others are details.
    const name = description.trim().split("\n")[0]!;
    return {
      key: nameKey(name),
      name,
      cents: sign * toAwg(cents, awgRate),
      count: sign,
      quantityMilli: sign * quantityMilli,
    };
  });

/**
 * A credit note takes from the day of its invoice, as voiding does with a receipt. So no day
 * is ever below zero, and an invoice that was credited whole does not count.
 */
function ofInvoice(invoice: SoldInvoice): SalesSummary {
  const { issueDate, awgRate, creditedCents, totals } = invoice;
  const credited = creditedCents > 0;
  const netCents = totals.totalCents - creditedCents;
  if (credited && netCents <= 0) return { ...NO_SALES, credited };
  const sold = { cents: toAwg(netCents, awgRate), count: 1 };
  const owedCents = toAwg(Math.max(0, netCents - invoice.paidCents), awgRate);
  const client = invoice.client.trim();
  return {
    ...NO_SALES,
    days: [{ day: issueDate, ...sold }],
    products: [
      ...productsOf(invoice, awgRate, 1),
      ...invoice.credits.flatMap((credit) => productsOf(credit, awgRate, -1)),
    ],
    customers: client ? [{ key: nameKey(client), name: client, ...sold }] : [],
    credited,
    dollars: invoice.currency === "USD",
    paidCents: sold.cents - owedCents,
    owedCents,
  };
}

/** The payments are those of the same days, also for invoices from before them. */
export const summarizeInvoices = (
  invoices: readonly SoldInvoice[],
  payments: readonly InvoicePayment[],
): SalesSummary =>
  mergeSales([
    ...invoices.map(ofInvoice),
    ...payments.map(({ method = "other", awgCents }) => ({
      ...NO_SALES,
      methods: [{ method, cents: awgCents, count: awgCents > 0 ? 1 : 0 }],
    })),
  ]);
