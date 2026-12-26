import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { RATE_SCALE, toAwg } from "../money";
import { accentText, contrast, onColor, WHITE } from "./color";
import { blockers, checkDocument, misstatesAdvance } from "./compliance";
import { documentFacts } from "./facts";
import { sampleDocument } from "./fixture";
import { layoutInvoice, type Operation } from "./layout";
import { LIMITS } from "../limits";
import { DEFAULT_BRANDING, type Line } from "./model";
import { pdfFileName } from "./fileName";
import { renderInvoicePdf } from "./pdf";
import { measure, sanitize, unprintable, wrap } from "./text";
import {
  balanceOf,
  computeTotals,
  creditedFlorins,
  creditProblem,
  statusOf,
  settleEntries,
} from "./totals";

const line = (unitPriceCents: number, taxCategory: Line["taxCategory"] = "taxable"): Line => ({
  description: "Item",
  quantityMilli: 1000,
  unitPriceCents,
  taxCategory,
});

describe("text the fonts cannot print", () => {
  it("is found, except for accents and invisible marks", () => {
    expect(unprintable("Danki 🦉 señor Łukasz\u200b", "sans")).toEqual(["🦉"]);
    expect(unprintable("會社 會", "serif")).toEqual(["會", "社"]);
    expect(sanitize("a\u200bb 🦉", "sans")).toBe("ab ?");
  });
});

describe("facts", () => {
  it("say everything on the page, and how to pay only on invoices", () => {
    const overrides = {
      currency: "USD",
      awgRate: 17_900,
      discountBps: 1000,
      prepaidDate: "2026-11-15",
      creditOfNumber: "INV-00041",
      creditReason: "Not delivered",
    } as const;
    const labels = (kind: "invoice" | "credit") => {
      const { meta, sums, paragraphs } = documentFacts(sampleDocument({ ...overrides, kind }));
      return [...meta, ...sums, ...paragraphs].map(({ label }) => label);
    };
    expect(labels("credit")).toEqual([
      "Date",
      "Delivery date",
      "Due date",
      "Prepayment date",
      "Corrects invoice",
      "Subtotal",
      "Discount 10%",
      "Reason",
    ]);
    expect(labels("invoice")).toContain("Payment details");
    expect(documentFacts(sampleDocument(overrides)).remarks[0]).toMatch(/^Equivalent AWG/);
  });

  it("include numbers that no PDF can print", () => {
    const codes = (document: object) =>
      blockers(checkDocument(sampleDocument(document))).map(({ code }) => code);
    expect(codes({ number: "D🌸-00001" })).toEqual(["unprintable"]);
    expect(codes({ creditOfNumber: "D🌸-00001" })).toEqual(["unprintable"]);
  });
});

describe("totals", () => {
  it("spreads the discount over taxable and exempt lines without losing a cent", () => {
    const totals = computeTotals([line(3333), line(6667, "exempt")], 1250);
    expect(totals).toEqual({
      subtotalCents: 10_000,
      discountCents: 1250,
      totalCents: 8750,
      taxableCents: 2916,
      exemptCents: 5834,
    });
  });

  it("collects the taxable part in proportion to what is left after credit notes", () => {
    const invoice = { totalCents: 10_000, taxableCents: 3333, awgRate: RATE_SCALE };
    const paid = (amountCents: number, creditedCents = 0, creditedTaxableCents = 0) =>
      settleEntries(invoice, [{ amountCents, creditedCents, creditedTaxableCents }]).moves[0]
        ?.awgTaxableCents;
    expect(paid(3333)).toBe(1111);
    expect(paid(10_000)).toBe(3333);
    // All the exempt lines were credited: everything that is left is taxable.
    expect(paid(1000, 6667)).toBe(1000);
    // Paid in full before that credit note. The part to refund is exempt.
    expect(paid(10_000, 6667)).toBe(3333);
    expect(paid(0, 10_000, 3333)).toBe(0);
  });

  it("accepts credit notes only for what is left of each kind", () => {
    const left = { totalCents: 10_000, taxableCents: 4000, exemptCents: 6000 };
    const credit = (taxableCents: number, exemptCents: number) =>
      creditProblem({ totalCents: taxableCents + exemptCents, taxableCents, exemptCents }, left);
    expect(credit(4000, 6000)).toBeNull();
    expect(credit(4001, 5000)).toBeNull();
    expect(credit(5000, 0)).toBe("creditCategory");
    expect(credit(4000, 6001)).toBe("creditTooLarge");
  });

  it("takes off in parts exactly the florins of the whole", () => {
    const parts = [creditedFlorins(0, 1002, 17_900), creditedFlorins(1002, 1002, 17_900)];
    expect(parts).toEqual([1794, 1793]);
    expect(toAwg(2004, 17_900)).toBe(1794 + 1793);
  });

  it("derives balance and status", () => {
    expect(statusOf({ totalCents: 100, paidCents: 0, creditedCents: 0 })).toBe("open");
    expect(statusOf({ totalCents: 100, paidCents: 60, creditedCents: 40 })).toBe("paid");
    expect(statusOf({ totalCents: 100, paidCents: 0, creditedCents: 100 })).toBe("credited");
    expect(statusOf({ totalCents: 100, paidCents: 100, creditedCents: 40 })).toBe("refund");
    expect(statusOf({ totalCents: 100, paidCents: 60, creditedCents: 100 })).toBe("refund");
    expect(balanceOf({ totalCents: 100, paidCents: 100, creditedCents: 40 })).toBe(-40);
  });
});

describe("compliance", () => {
  it("accepts a complete invoice", () => expect(checkDocument(sampleDocument())).toEqual([]));

  it("names every missing legal field", () => {
    const document = sampleDocument({
      issuer: { legalName: "", address: " ", persoonsnummer: "123" },
      client: { name: "Someone", address: "" },
      supplyDate: "",
      lines: [
        { ...line(100), description: "" },
        { ...line(100), quantityMilli: 0 },
      ],
    });
    expect(blockers(checkDocument(document)).map((finding) => finding.code)).toEqual([
      "issuerName",
      "issuerAddress",
      "issuerPersoonsnummer",
      "clientAddress",
      "supplyDate",
      "lineDescription",
      "lineQuantity",
    ]);
  });

  it("says where each problem is", () => {
    const document = sampleDocument({
      lines: [line(100), { ...line(100), description: "Danki 🦉" }],
      notes: "🌴",
    });
    expect(blockers(checkDocument(document))).toEqual([
      expect.objectContaining({ code: "unprintable", field: "description", line: 1, detail: "🦉" }),
      expect.objectContaining({ code: "unprintable", field: "notes", detail: "🌴" }),
    ]);
  });

  it("tells a missing date from one that is not real", () => {
    const codes = (change: Parameters<typeof sampleDocument>[0]) =>
      blockers(checkDocument(sampleDocument(change))).map(({ code, field }) => [code, field]);
    expect(codes({ issueDate: "" })).toEqual([["issueDate", "issueDate"]]);
    expect(codes({ issueDate: "0202-12-01" })).toEqual([["invalidDate", "issueDate"]]);
    expect(codes({ prepaidDate: "" })).toEqual([["prepaidDate", "prepaidDate"]]);
    expect(codes({ dueDate: "3026-12-01", prepaidDate: "0202-12-01" })).toEqual([
      ["invalidDate", "dueDate"],
      ["invalidDate", "prepaidDate"],
    ]);
  });

  it("compares the advance payment on the invoice with the first one received", () => {
    const invoice = { issueDate: "2026-12-10" };
    expect(misstatesAdvance(invoice, "2026-12-09")).toBe(true);
    expect(misstatesAdvance(invoice, "2026-12-10")).toBe(false);
    const declared = { ...invoice, prepaidDate: "2026-12-01" };
    expect(misstatesAdvance(declared, "2026-12-01")).toBe(false);
    expect(misstatesAdvance(declared, "2026-12-09")).toBe(true);
    // It says that there was an advance, and there was none.
    expect(misstatesAdvance(declared, "2026-12-15")).toBe(true);
  });

  it("warns about invoices sent after the 15th of the next month", () => {
    const onTime = sampleDocument({ supplyDate: "2026-10-31", issueDate: "2026-11-15" });
    const late = sampleDocument({ supplyDate: "2026-10-31", issueDate: "2026-11-16" });
    expect(checkDocument(onTime)).toEqual([]);
    expect(checkDocument(late)).toEqual([
      { code: "lateInvoice", severity: "warning", field: "issueDate" },
    ]);
  });

  it("warns when the date goes back behind the last issued document", () => {
    expect(checkDocument(sampleDocument(), { lastIssueDate: "2026-12-05" })).toEqual([
      { code: "datedBeforeLast", severity: "warning", field: "issueDate" },
    ]);
  });
});

describe("text", () => {
  it("replaces characters the fonts cannot draw", () => {
    expect(sanitize("Café Ñandú € 🎉", "sans")).toBe("Café Ñandú € ?");
  });

  it("wraps inside the width and breaks words that are too long", () => {
    for (const text of wrap(`short words and ${"x".repeat(200)}`, "sans", "regular", 10, 100)) {
      expect(measure(text, "sans", "regular", 10)).toBeLessThanOrEqual(100);
    }
  });
});

describe("color", () => {
  it.each(["#F2B705", "#FFFFFF", "#0B6E69", "#000000"])("keeps %s readable", (accent) => {
    expect(contrast(accentText(accent), WHITE)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(onColor(accent), accent)).toBeGreaterThan(3);
  });
});

describe("layout", () => {
  const texts = (operations: Operation[]) =>
    operations.flatMap((operation) => (operation.type === "text" ? [operation.text] : []));

  it("prints texts of any allowed length, apart from each other", () => {
    const long = (length: number) =>
      "Cunucu services and supplies ".repeat(30).slice(0, length - 4) + " END";
    const pages = (["clean", "band", "classic"] as const).flatMap((template) =>
      (["a4", "letter"] as const).flatMap((paper) =>
        (["en", "nl", "pap"] as const).flatMap((language, turn) => {
          const font = turn % 2 === 0 ? ("serif" as const) : ("sans" as const);
          const document = sampleDocument({
            kind: "credit",
            language,
            footer: long(LIMITS.footer),
            reference: long(LIMITS.reference),
            prepaidDate: "2026-11-15",
            creditOfNumber: "INVOICE-202699999",
            branding: { ...DEFAULT_BRANDING, template, paper, font },
          });
          document.issuer = {
            legalName: long(LIMITS.name),
            tradeName: long(LIMITS.name),
            address: long(LIMITS.address),
            persoonsnummer: long(LIMITS.registration),
            kvkNumber: long(LIMITS.registration),
            email: long(LIMITS.email),
            phone: long(LIMITS.phone),
            website: long(LIMITS.website),
          };
          document.client = {
            name: long(LIMITS.name),
            address: long(LIMITS.address),
            email: long(LIMITS.email),
            phone: long(LIMITS.phone),
            taxId: long(LIMITS.registration),
          };
          const layout = layoutInvoice(document);
          const all = texts(layout.pages.flatMap((page) => page.operations)).join(" ");
          // Every text above to its end, and some of them again in the header and the foot.
          expect(all.match(/END/g)?.length, `${template} ${paper} ${language}`).toBeGreaterThan(15);
          return layout.pages.map(({ operations }) => ({
            operations,
            height: layout.height,
            font,
          }));
        }),
      ),
    );
    for (const { operations, height, font } of pages) {
      const boxes = operations.flatMap((operation) =>
        operation.type === "text"
          ? [
              {
                ...operation,
                end: operation.x + measure(operation.text, font, operation.weight, operation.size),
              },
            ]
          : [],
      );
      for (const [index, a] of boxes.entries()) {
        expect(a.y).toBeLessThan(height - 20);
        for (const b of boxes.slice(index + 1)) {
          const beside = a.end <= b.x + 0.1 || b.end <= a.x + 0.1;
          const apart = Math.abs(a.y - b.y) >= Math.min(a.size, b.size) * 0.9;
          expect(beside || apart, `"${a.text}" over "${b.text}"`).toBe(true);
        }
      }
    }
  });

  it.each(["clean", "band", "classic"] as const)(
    "prints every legal field with the %s template",
    (template) => {
      const document = sampleDocument({ branding: { ...DEFAULT_BRANDING, template } });
      const all = texts(layoutInvoice(document).pages.flatMap((page) => page.operations)).join(
        "\n",
      );
      for (const expected of [
        "INV-00042",
        "1 Dec 2026",
        "28 Nov 2026",
        "Cunucu Studio VBA",
        "Persoonsnummer 12345678",
        "Playa Kitchen NV",
        "Noord, Aruba",
        "Photography session",
        "2.5",
        "120.00",
        "AWG 2,450.00",
      ]) {
        expect(all).toContain(expected);
      }
    },
  );

  it("breaks pages, repeats the table header and stays inside the paper", () => {
    const lines = Array.from({ length: 60 }, (_, index) => ({
      ...line(100),
      description: `Row ${index}`,
    }));
    const layout = layoutInvoice(sampleDocument({ lines, notes: "word ".repeat(1500) }));
    expect(layout.pages.length).toBeGreaterThan(2);
    expect(texts(layout.pages[1]!.operations)).toContain("Description");
    for (const page of layout.pages) {
      for (const operation of page.operations) {
        if (operation.type !== "text") continue;
        expect(operation.y).toBeLessThan(layout.height);
        const end =
          operation.x + measure(operation.text, layout.font, operation.weight, operation.size);
        expect(end).toBeLessThanOrEqual(layout.width - 47);
      }
    }
  });
});

describe("pdf", () => {
  it("creates a readable file with metadata", async () => {
    const bytes = await renderInvoicePdf(sampleDocument(), { createdAt: 0 });
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBe(1);
    expect(pdf.getTitle()).toBe("Invoice INV-00042");
  });

  it("names the file after the number and the client", () => {
    expect(
      pdfFileName(sampleDocument({ client: { name: "Café Ñandú & Co.", address: "x" } })),
    ).toBe("INV-00042_Cafe-Nandu-Co.pdf");
  });
});
