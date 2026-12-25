import { applyBps, lineTotal, roundCents } from "../money";
import type { InvoiceStatus, Line, TaxRegime, Totals } from "./model";

export function computeTotals(
  lines: readonly Line[],
  discountBps: number,
  regime: TaxRegime,
): Totals {
  let subtotalCents = 0;
  let taxableBefore = 0;
  for (const line of lines) {
    const amount = lineTotal(line.quantityMilli, line.unitPriceCents);
    subtotalCents += amount;
    if (regime === "standard" && line.taxCategory === "taxable") taxableBefore += amount;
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

/**
 * The taxable part of a payment. It works on running totals, so the parts of
 * several payments always add up to the taxable part of the whole.
 */
export function taxableShare(
  totals: Pick<Totals, "totalCents" | "taxableCents">,
  alreadyPaidCents: number,
  amountCents: number,
): number {
  if (totals.totalCents === 0) return 0;
  const upTo = (paid: number) => roundCents((paid * totals.taxableCents) / totals.totalCents);
  return upTo(alreadyPaidCents + amountCents) - upTo(alreadyPaidCents);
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

export function formatNumber(prefix: string, sequence: number): string {
  return `${prefix}${String(sequence).padStart(5, "0")}`;
}
