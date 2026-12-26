/** A receipt for a sale that is paid on the spot. It needs no customer details. */
import { type Infer, v } from "convex/values";
import type { Currency, DocumentLanguage, Issuer, PaymentMethod } from "../invoice/model";
import { lineTotal, MAX_CENTS } from "../money";

export const vReceiptLine = v.object({
  description: v.string(),
  quantityMilli: v.number(),
  unitPriceCents: v.number(),
});
export type ReceiptLine = Infer<typeof vReceiptLine>;

export const RECEIPT_PREFIX = "R-";

/** Everything needed to draw one receipt. Frozen when it is made. */
export type ReceiptDocument = {
  number: string;
  /** Milliseconds. Printed as the date and time in Aruba. */
  issuedAt: number;
  currency: Currency;
  language: DocumentLanguage;
  method: PaymentMethod;
  issuer: Issuer;
  customer?: string;
  lines: ReceiptLine[];
  totalCents: number;
  /** Instead of the usual "thank you". */
  footer?: string;
  voided: boolean;
  /** Where the customer finds the receipt. Printed as a QR code. */
  url?: string;
};

export function receiptTotal(lines: readonly ReceiptLine[]): number {
  return lines.reduce((sum, line) => sum + lineTotal(line.quantityMilli, line.unitPriceCents), 0);
}

/** Something has to be charged, up to the largest amount allowed. */
export function totalProblem(totalCents: number): "zero" | "tooLarge" | null {
  if (totalCents <= 0) return "zero";
  return totalCents > MAX_CENTS ? "tooLarge" : null;
}
