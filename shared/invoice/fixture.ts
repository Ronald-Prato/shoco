/** A sample document for tests and for previews before the business has data. */
import { DEFAULT_BRANDING, type InvoiceDocument, type Line } from "./model";
import { computeTotals } from "./totals";

const lines: Line[] = [
  {
    description: "Website design\nHome, menu and booking pages",
    quantityMilli: 1000,
    unitPriceCents: 185_000,
    taxCategory: "taxable",
  },
  {
    description: "Photography session",
    quantityMilli: 2500,
    unitPriceCents: 12_000,
    taxCategory: "taxable",
  },
  {
    description: "Hosting, 12 months",
    quantityMilli: 12_000,
    unitPriceCents: 2_500,
    taxCategory: "taxable",
  },
];

export function sampleDocument(overrides: Partial<InvoiceDocument> = {}): InvoiceDocument {
  const base: InvoiceDocument = {
    kind: "invoice",
    number: "INV-00042",
    issueDate: "2026-12-01",
    supplyDate: "2026-11-28",
    dueDate: "2026-12-31",
    currency: "AWG",
    awgRate: 10_000,
    language: "en",
    issuer: {
      legalName: "Cunucu Studio VBA",
      address: "Caya G.F. Betico Croes 12\nOranjestad, Aruba",
      persoonsnummer: "12345678",
      kvkNumber: "H12345.0",
      email: "hello@example.com",
      phone: "+297 000 0000",
    },
    client: { name: "Playa Kitchen NV", address: "J.E. Irausquin Blvd 45\nNoord, Aruba" },
    lines,
    discountBps: 0,
    totals: computeTotals(lines, 0, "standard"),
    paymentInstructions: "Bank transfer\nAccount 0000000000\nPlease mention the invoice number.",
    branding: DEFAULT_BRANDING,
  };
  const merged = { ...base, ...overrides };
  return {
    ...merged,
    totals: overrides.totals ?? computeTotals(merged.lines, merged.discountBps, "standard"),
  };
}
