import { type ReceiptDocument, receiptTotal } from "./model";

const SAMPLE_LINES = [
  { description: "Pan bati", quantityMilli: 2000, unitPriceCents: 350 },
  { description: "Keshi yena", quantityMilli: 1000, unitPriceCents: 2850 },
  { description: "Catch of the day", quantityMilli: 1000, unitPriceCents: 3900 },
  { description: "Batido", quantityMilli: 3000, unitPriceCents: 700 },
];

/** An invented sale, for the landing page and the tests. */
export function sampleReceipt(overrides: Partial<ReceiptDocument> = {}): ReceiptDocument {
  const lines = overrides.lines ?? SAMPLE_LINES;
  return {
    number: "R-00128",
    issuedAt: Date.UTC(2026, 7, 20, 18, 35),
    currency: "AWG",
    language: "en",
    method: "card",
    issuer: {
      legalName: "Cunucu Kitchen VBA",
      tradeName: "Cunucu Kitchen",
      address: "Caya G.F. Betico Croes 12\nOranjestad, Aruba",
      persoonsnummer: "12345678",
      phone: "+297 593 0000",
    },
    lines,
    totalCents: receiptTotal(lines),
    voided: false,
    ...overrides,
  };
}
