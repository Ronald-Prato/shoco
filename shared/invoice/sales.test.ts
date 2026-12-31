import { describe, expect, it } from "vitest";
import { mergeSales, summarizeSales } from "../receipt/sales";
import type { Line } from "./model";
import { type SoldInvoice, summarizeInvoices } from "./sales";
import { computeTotals } from "./totals";

const line = (description: string, unitPriceCents: number, quantityMilli = 1000): Line => ({
  description,
  unitPriceCents,
  quantityMilli,
  taxCategory: "taxable",
});
const billed = (lines: Line[], discountBps = 0) => ({
  lines,
  totals: computeTotals(lines, discountBps),
});
const invoice = (overrides: Partial<SoldInvoice> = {}): SoldInvoice => ({
  ...billed([line("Website\nHome and menu", 10_000), line("Photos", 5_000, 2000)]),
  issueDate: "2026-12-01",
  currency: "AWG",
  awgRate: 10_000,
  client: "Playa Kitchen NV",
  paidCents: 0,
  creditedCents: 0,
  credits: [],
  ...overrides,
});

describe("sales with invoices", () => {
  it("counts an invoice on its date, paid or not, and its payments apart", () => {
    const summary = summarizeInvoices(
      [invoice({ paidCents: 5_000 })],
      [
        { method: "bank", awgCents: 5_000 },
        { method: "bank", awgCents: -1_000 },
        { awgCents: 300 },
      ],
    );
    expect(summary.days).toEqual([{ day: "2026-12-01", cents: 20_000, count: 1 }]);
    expect(summary).toMatchObject({ paidCents: 5_000, owedCents: 15_000, credited: false });
    expect(summary.methods).toEqual([
      { method: "bank", cents: 4_000, count: 1 },
      { method: "other", cents: 300, count: 1 },
    ]);
    expect(summary.products.map(({ name, cents }) => [name, cents])).toEqual([
      ["Website", 10_000],
      ["Photos", 10_000],
    ]);
    expect(summary.hours).toEqual([]);
  });

  it("shares the discount among the lines and turns dollars into florins", () => {
    const lines = [line("Tour", 10_000), line("Lunch", 5_000)];
    const summary = summarizeInvoices(
      [invoice({ ...billed(lines, 1000), currency: "USD", awgRate: 17_900 })],
      [],
    );
    expect(summary.days[0]?.cents).toBe(24_165);
    expect(summary.products.map(({ cents }) => cents)).toEqual([16_110, 8_055]);
    expect(summary.dollars).toBe(true);
  });

  it("takes credit notes off the products they name, and leaves out what was credited whole", () => {
    const photos = billed([line("photos", 5_000)]);
    const whole = invoice();
    const summary = summarizeInvoices(
      [
        invoice({ creditedCents: 5_000, credits: [photos], paidCents: 20_000 }),
        { ...whole, creditedCents: whole.totals.totalCents, credits: [whole] },
      ],
      [],
    );
    expect(summary.days).toEqual([{ day: "2026-12-01", cents: 15_000, count: 1 }]);
    expect(summary.products).toMatchObject([
      { key: "website", cents: 10_000, quantityMilli: 1000 },
      { key: "photos", cents: 5_000, quantityMilli: 1000 },
    ]);
    // What was paid in excess is a refund to make, not a sale.
    expect(summary).toMatchObject({ credited: true, paidCents: 15_000, owedCents: 0 });
  });

  it("adds up with receipts: the same customer is one", () => {
    const receipts = summarizeSales([
      {
        issuedAt: Date.parse("2026-12-01T16:00:00Z"),
        currency: "AWG",
        method: "bank",
        customer: "playa kitchen nv",
        lines: [{ description: "Photos", quantityMilli: 1000, unitPriceCents: 700 }],
        totalCents: 700,
      },
    ]);
    const invoices = summarizeInvoices([invoice()], [{ method: "bank", awgCents: 2_000 }]);
    const both = mergeSales([receipts, invoices]);
    expect(both.days).toEqual([{ day: "2026-12-01", cents: 20_700, count: 2 }]);
    expect(both.methods).toEqual([{ method: "bank", cents: 2_700, count: 2 }]);
    expect(both.customers).toMatchObject([{ cents: 20_700, count: 2 }]);
    expect(both.products.find(({ key }) => key === "photos")?.cents).toBe(10_700);
  });
});
