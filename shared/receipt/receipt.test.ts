import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { measure } from "../invoice/text";
import { MAX_CENTS } from "../money";
import { sampleReceipt } from "./fixture";
import { layoutReceipt } from "./layout";
import type { ReceiptDocument } from "./model";
import { renderReceiptPdf } from "./pdf";

const texts = (receipt: ReceiptDocument) =>
  layoutReceipt(receipt).pages[0]!.operations.flatMap((operation) =>
    operation.type === "text" ? [operation] : [],
  );
const printed = (receipt: ReceiptDocument) =>
  texts(receipt)
    .map(({ text }) => text)
    .join("\n");

/** Every text stays on the paper and no two of them touch. */
function expectTidy(receipt: ReceiptDocument) {
  const { width, height } = layoutReceipt(receipt);
  const boxes = texts(receipt).map(({ x, y, text, size, weight }) => ({
    text,
    y,
    left: x,
    right: x + measure(text, "mono", weight, size),
  }));
  for (const box of boxes) {
    expect(box.left, box.text).toBeGreaterThanOrEqual(12.9);
    expect(box.right, box.text).toBeLessThanOrEqual(width - 12.9);
    expect(box.y).toBeLessThan(height);
    for (const other of boxes) {
      if (other === box || other.y !== box.y || other.left < box.left) continue;
      expect(other.left, `${box.text} | ${other.text}`).toBeGreaterThan(box.right);
    }
  }
}

describe("receipt layout", () => {
  it("prints what a cash register receipt needs", () => {
    const text = printed(sampleReceipt());
    for (const part of [
      "CUNUCU KITCHEN",
      "Cunucu Kitchen VBA",
      "Oranjestad, Aruba",
      "Persoonsnummer: 12345678",
      "RECEIPT: R-00128",
      "DATE: 20 Aug 2026",
      // 18:35 in UTC.
      "TIME: 14:35",
      "CARD",
      "Catch of the day",
      "AWG 95.50",
      "THANK YOU FOR YOUR PURCHASE!",
    ]) {
      expect(text).toContain(part);
    }
  });

  it("says when it is void, and shows the QR code only while there is a page", () => {
    expect(printed(sampleReceipt())).not.toContain("VOID");
    expect(printed(sampleReceipt({ voided: true }))).toContain("*** VOID ***");
    const squares = (receipt: ReceiptDocument) =>
      layoutReceipt(receipt).pages[0]!.operations.filter(({ type }) => type === "rect").length;
    expect(squares(sampleReceipt())).toBe(0);
    expect(squares(sampleReceipt({ url: "https://example.com/r/abc" }))).toBeGreaterThan(50);
  });

  it("prints who bought only if there is a name", () => {
    expect(printed(sampleReceipt())).not.toContain("CUSTOMER");
    expect(printed(sampleReceipt({ customer: "Jon Doe" }))).toContain("CUSTOMER: Jon Doe");
    expectTidy(sampleReceipt({ customer: "Maria Croes ".repeat(13) }));
  });

  it("keeps everything on the paper, in every language and with any amount", () => {
    const long = "A very long description that does not fit in one row ".repeat(3);
    for (const language of ["en", "nl", "pap"] as const) {
      expectTidy(sampleReceipt({ language, method: "bank" }));
      for (const unitPriceCents of [1, 99_999, 12_345_678, MAX_CENTS]) {
        const lines = [
          { description: long, quantityMilli: 1000, unitPriceCents },
          { description: "x".repeat(90), quantityMilli: 1, unitPriceCents },
        ];
        expectTidy(sampleReceipt({ language, lines, currency: "USD", voided: true }));
      }
      const many = [{ description: long, quantityMilli: 1_000_000_000, unitPriceCents: 1 }];
      expectTidy(sampleReceipt({ language, lines: many }));
    }
  });
});

describe("receipt PDF", () => {
  it("is one page of 80 mm, always the same for the same receipt", async () => {
    const receipt = sampleReceipt({ url: "https://example.com/r/abc" });
    const [first, second] = await Promise.all([
      renderReceiptPdf(receipt),
      renderReceiptPdf(receipt),
    ]);
    const pdf = await PDFDocument.load(first);
    expect(pdf.getPageCount()).toBe(1);
    expect(pdf.getPage(0).getWidth()).toBeCloseTo(226.77);
    expect(pdf.getTitle()).toBe("Receipt R-00128");
    expect(second.length).toBe(first.length);
  });
});
