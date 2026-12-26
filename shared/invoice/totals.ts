import { applyBps, lineTotal, MAX_CENTS, mulDiv, toAwg } from "../money";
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
  const balance = balanceOf(settlement);
  if (balance !== 0) return balance > 0 ? "open" : "refund";
  return settlement.creditedCents >= settlement.totalCents ? "credited" : "paid";
}

type TaxedSettlement = Settlement & { taxableCents: number; creditedTaxableCents: number };

/**
 * The taxable part of everything collected so far on an invoice. Money pays for
 * what is left of the invoice after its credit notes, in proportion. Whatever was
 * paid above that is the credited part, waiting to be refunded.
 */
function taxableCollected(invoice: TaxedSettlement): number {
  const { paidCents, creditedCents, creditedTaxableCents } = invoice;
  const net = invoice.totalCents - creditedCents;
  const netTaxable = invoice.taxableCents - creditedTaxableCents;
  if (paidCents > net && creditedCents > 0) {
    return netTaxable + mulDiv(paidCents - net, creditedTaxableCents, creditedCents);
  }
  return net === 0 ? 0 : mulDiv(paidCents, netTaxable, net);
}

/** Something that changed what an invoice collected: money in or out, or a credit note. */
export type LedgerEntry = {
  /** Negative for refunds, zero for credit notes. */
  amountCents: number;
  creditedCents: number;
  creditedTaxableCents: number;
};

/** Whether, at the end of some day, more had been returned to the customer than was paid. */
export function hasEarlyRefund(entries: readonly { date: string; amountCents: number }[]): boolean {
  let paid = 0;
  return entries.some(({ date, amountCents }, index) => {
    paid += amountCents;
    return paid < 0 && entries[index + 1]?.date !== date;
  });
}

/** How much an entry moves the florins collected, and their taxable part. */
export type Collected = { awgCents: number; awgTaxableCents: number };

/**
 * Goes through the entries of an invoice from the oldest date to the newest and
 * works out what each one collected. Every move is the difference between two
 * running totals, so a month depends on what happened up to its end and never on
 * the order in which things were typed, and no cent is lost to rounding.
 */
export function settleEntries(
  invoice: { totalCents: number; taxableCents: number; awgRate: number },
  entries: readonly LedgerEntry[],
) {
  const state = { paidCents: 0, creditedCents: 0, creditedTaxableCents: 0 };
  let before: Collected = { awgCents: 0, awgTaxableCents: 0 };
  const moves = entries.map((entry): Collected => {
    state.paidCents += entry.amountCents;
    state.creditedCents += entry.creditedCents;
    state.creditedTaxableCents += entry.creditedTaxableCents;
    const { totalCents, taxableCents, awgRate } = invoice;
    const taxable = taxableCollected({ totalCents, taxableCents, ...state });
    const after = {
      awgCents: toAwg(state.paidCents, awgRate),
      awgTaxableCents: toAwg(taxable, awgRate),
    };
    const move = {
      awgCents: after.awgCents - before.awgCents,
      awgTaxableCents: after.awgTaxableCents - before.awgTaxableCents,
    };
    before = after;
    return move;
  });
  return { ...state, moves };
}

/** What is left of an invoice to credit. */
export type Creditable = Pick<Totals, "totalCents" | "taxableCents" | "exemptCents">;

/**
 * The florins that a credit note takes off, after others that took off `creditedCents`.
 * The difference of two running totals, so all of them together undo the invoice exactly.
 */
export function creditedFlorins(creditedCents: number, cents: number, awgRate: number): number {
  return toAwg(creditedCents + cents, awgRate) - toAwg(creditedCents, awgRate);
}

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

/**
 * What may go before a number. Two prefixes that look the same must be the same, so
 * there are no invisible characters, lookalikes or repeated spaces.
 */
export function isPrefix(text: string): boolean {
  return /^[A-Za-z0-9/._#-]*( [A-Za-z0-9/._#-]+)* ?$/.test(text);
}

export function formatNumber(prefix: string, sequence: number): string {
  return `${prefix}${String(sequence).padStart(5, "0")}`;
}
