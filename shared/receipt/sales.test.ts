import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { startInAruba } from "../dates";
import { toXlsx } from "../xlsx";
import { historySheets, type HistoryTexts } from "./history";
import {
  joinSpans,
  MAX_SPAN_DAYS,
  mergeSales,
  PERIODS,
  periodSpans,
  soldIn,
  type SoldReceipt,
  spanDays,
  summarizeSales,
  weekdayOf,
} from "./sales";

const line = (description: string, unitPriceCents: number, quantityMilli = 1000) => ({
  description,
  unitPriceCents,
  quantityMilli,
});
const at = (day: string, hour = 12) => startInAruba(day) + hour * 3_600_000;
const sale = (overrides: Partial<SoldReceipt> = {}): SoldReceipt => ({
  issuedAt: at("2026-12-21"),
  currency: "AWG",
  method: "cash",
  lines: [line("Batido", 700)],
  totalCents: 700,
  ...overrides,
});

describe("sales", () => {
  it("adds up by day, method, hour, product and customer", () => {
    const summary = summarizeSales([
      sale({ customer: "José Croes", lines: [line("Café", 300, 2000)], totalCents: 600 }),
      sale({
        issuedAt: at("2026-12-22", 23.99),
        method: "card",
        customer: " jose  croes ",
        lines: [line("cafe ", 300), line("Batido", 700)],
        totalCents: 1000,
      }),
    ]);
    expect(summary.days).toEqual([
      { day: "2026-12-21", cents: 600, count: 1 },
      { day: "2026-12-22", cents: 1000, count: 1 },
    ]);
    expect(summary.methods).toEqual([
      { method: "cash", cents: 600, count: 1 },
      { method: "card", cents: 1000, count: 1 },
    ]);
    // A Monday at noon, and a Tuesday right before midnight, in Aruba.
    expect(summary.hours.map(({ hour }) => hour)).toEqual([12, 47]);
    expect(summary.products).toEqual([
      { key: "cafe", name: "cafe", cents: 900, count: 2, quantityMilli: 3000 },
      { key: "batido", name: "Batido", cents: 700, count: 1, quantityMilli: 1000 },
    ]);
    expect(summary.customers).toMatchObject([{ key: "jose croes", cents: 1600, count: 2 }]);
  });

  it("leaves void receipts out and turns dollars into florins", () => {
    const summary = summarizeSales([
      sale({ voidedAt: 1, customer: "Nobody" }),
      sale({ currency: "USD", lines: [line("Tour", 10_000)], totalCents: 10_000 }),
    ]);
    expect(summary).toMatchObject({ voided: 1, dollars: true, customers: [] });
    expect(summary.days).toEqual([{ day: "2026-12-21", cents: 17_900, count: 1 }]);
    expect(summary.products[0]?.cents).toBe(17_900);
  });

  it("says the same in one request or in many", () => {
    const receipts = ["2026-11-30", "2026-12-01", "2026-12-02"].map((day) =>
      sale({ issuedAt: at(day), customer: "Ana" }),
    );
    const parts = receipts.map((receipt) => summarizeSales([receipt]));
    expect(mergeSales(parts)).toEqual(summarizeSales(receipts));
    expect(soldIn(mergeSales(parts), { from: "2026-12-01", to: "2026-12-31" })).toEqual({
      cents: 1400,
      count: 2,
    });
  });

  it("compares each period with as many days before it", () => {
    const week = periodSpans("week", "2026-12-26");
    expect([week.before[0]?.from, week.before[6]?.to]).toEqual(["2026-12-13", "2026-12-19"]);
    expect([week.now[0]?.from, week.now[6]?.to]).toEqual(["2026-12-20", "2026-12-26"]);
    const month = periodSpans("month", "2026-12-26");
    const weekdays = (spans: typeof month.now) => spans.map(({ from }) => weekdayOf(from));
    expect(weekdays(month.now)).toEqual(weekdays(month.before));
    const year = periodSpans("year", "2026-12-26");
    expect(year.now[0]).toEqual({ from: "2026-01-01", to: "2026-01-31" });
    expect(year.now[11]).toEqual({ from: "2026-12-01", to: "2026-12-26" });
    expect(year.before[11]).toEqual({ from: "2025-12-01", to: "2025-12-26" });
    // The year before a leap one has no such day.
    expect(periodSpans("year", "2028-02-29").before[11]?.to).toBe("2027-02-28");
  });

  it("asks for all the days once, and never for too many at a time", () => {
    for (const period of PERIODS) {
      for (const today of ["2026-01-01", "2026-03-01", "2026-12-31", "2028-02-29"]) {
        for (const spans of Object.values(periodSpans(period, today))) {
          const joined = joinSpans(spans);
          const days = (list: typeof spans) => list.reduce((sum, span) => sum + spanDays(span), 0);
          expect(days(joined)).toBe(days(spans));
          expect(Math.max(...joined.map(spanDays))).toBeLessThanOrEqual(MAX_SPAN_DAYS);
          if (period !== "year") expect(joined).toHaveLength(1);
        }
      }
    }
  });
});

describe("history", () => {
  const names = [
    ..."receipts lines months number date customer method currency total totalAwg".split(" "),
    ..."status valid voided sold product quantity price amount month count average".split(" "),
  ];
  const texts = {
    ...Object.fromEntries(names.map((name) => [name, name])),
    methods: { cash: "Cash", card: "Card", bank: "Transfer", other: "Other" },
  } as unknown as HistoryTexts;
  const sheets = historySheets(
    [
      { ...sale({ customer: "=1+1", lines: [line("Té <frío> & más", 350, 1500)] }), number: "R-1" },
      { ...sale({ voidedAt: 1 }), number: "R-2" },
    ],
    texts,
    "es",
  );

  it("keeps void receipts, without adding them up", () => {
    const [receipts, lines, months] = sheets;
    expect(receipts.rows[0]?.slice(0, 7)).toEqual([
      "R-1",
      "2026-12-21 12:00",
      "=1+1",
      "Cash",
      "AWG",
      7,
      7,
    ]);
    expect(receipts.rows[1]?.slice(5, 8)).toEqual([7, 0, "voided"]);
    expect(lines.rows[0]?.slice(2, 6)).toEqual(["Té <frío> & más", 1.5, 3.5, 5.25]);
    expect(months.rows).toEqual([["dic 2026", 1, 7, 7]]);
  });

  it("is a workbook with real numbers, dates and plain text", () => {
    const files = unzipSync(toXlsx(sheets));
    const xml = (name: string) => strFromU8(files[name]!);
    expect(xml("xl/workbook.xml").match(/<sheet /g)).toHaveLength(3);
    const receipts = xml("xl/worksheets/sheet1.xml");
    // The 21st of December of 2026 at noon, as Excel counts.
    expect(receipts).toContain('<c r="B2" s="3"><v>46377.5</v></c>');
    expect(receipts).toContain('<c r="F2" s="2"><v>7</v></c>');
    // Not a formula.
    expect(receipts).toContain('t="inlineStr"><is><t xml:space="preserve">=1+1</t>');
    expect(xml("xl/worksheets/sheet2.xml")).toContain("Té &lt;frío&gt; &amp; más");
  });
});
