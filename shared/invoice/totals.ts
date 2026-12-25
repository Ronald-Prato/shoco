import { applyBps, lineTotal, MAX_CENTS, mulDiv } from "../money";
import type { InvoiceStatus, Line, Totals } from "./model";

/** Taxable and exempt say what was sold. Whether the business owes the tax is up to its regime. */
export function computeTotals(lines: readonly Line[], discountBps: number): Totals {
  let subtotalCents = 0;
  let taxableBefore = 0;
  for (const line of lines) {
    const amount = lineTotal(line.quantityMilli, line.unitPriceCents);
    subtotalCents += amount;
    if (line.taxCategory === "taxable") taxableBefore += amount;
  }
  const discountCents = applyBps(subtotalCents, discountBps);
  const totalCents = subtotalCents - discountCents;
  const allTaxable = taxableBefore === subtotalCents;
  const taxableCents = allTaxable
    ? totalCents
    : taxableBefore - applyBps(taxableBefore, discountBps);
  return {
    subtotalCents,
    discountCents,
    totalCents,
    taxableCents,
    exemptCents: totalCents - taxableCents,
  };
}

/** Whether each line, and all of them together, stay under the largest amount allowed. */
export function withinLimit(lines: readonly Line[]): boolean {
  let sum = 0;
  return lines.every((line) => {
    sum += lineTotal(line.quantityMilli, line.unitPriceCents);
    return sum <= MAX_CENTS;
  });
}

export type Settlement = { totalCents: number; paidCents: number; creditedCents: number };

/** What the customer still owes. Negative when the business owes a refund. */
export function balanceOf({ totalCents, paidCents, creditedCents }: Settlement): number {
  return totalCents - creditedCents - paidCents;
}

export function statusOf(settlement: Settlement): Exclude<InvoiceStatus, "draft" | "issued"> {
  if (settlement.creditedCents >= settlement.totalCents && settlement.totalCents > 0)
    return "credited";
  return balanceOf(settlement) > 0 ? "open" : "paid";
}

export type TaxedSettlement = Settlement & { taxableCents: number; creditedTaxableCents: number };

/**
 * The taxable part of everything collected so far on an invoice. Money pays for
 * what is left of the invoice after its credit notes, in proportion. Whatever was
 * paid above that is the credited part, waiting to be refunded.
 */
export function taxableCollected(invoice: TaxedSettlement): number {
  const { paidCents, creditedCents, creditedTaxableCents } = invoice;
  const net = invoice.totalCents - creditedCents;
  const netTaxable = invoice.taxableCents - creditedTaxableCents;
  if (paidCents > net) {
    return netTaxable + mulDiv(paidCents - net, creditedTaxableCents, creditedCents);
  }
  return net === 0 ? 0 : mulDiv(paidCents, netTaxable, net);
}

/** What is left of an invoice to credit. */
export type Creditable = Pick<Totals, "totalCents" | "taxableCents" | "exemptCents">;

/** Splitting a discounted invoice over several credit notes may round a cent differently. */
const ROUNDING_SLACK = 2;

export function creditProblem(
  credit: Creditable,
  left: Creditable,
): "creditTooLarge" | "creditCategory" | null {
  if (credit.totalCents > left.totalCents) return "creditTooLarge";
  const mixedUp =
    credit.taxableCents > left.taxableCents + ROUNDING_SLACK ||
    credit.exemptCents > left.exemptCents + ROUNDING_SLACK;
  return mixedUp ? "creditCategory" : null;
}

export function formatNumber(prefix: string, sequence: number): string {
  return `${prefix}${String(sequence).padStart(5, "0")}`;
}
