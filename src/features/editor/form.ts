/** What the editor holds: text exactly as typed, turned into numbers when it is saved. */
import type { FunctionArgs } from "convex/server";
import type { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { addDays } from "@shared/dates";
import type {
  ClientSnapshot,
  Currency,
  DocumentLanguage,
  InvoiceDocument,
  Line,
} from "@shared/invoice/model";
import { computeTotals, withinLimit } from "@shared/invoice/totals";
import {
  centsToInput,
  convert,
  parseMoney,
  parsePercent,
  parseQuantity,
  RATE_SCALE,
} from "@shared/money";
import type { Company } from "@/features/company/CompanyContext";
import { newKey } from "@/lib/key";

export type DraftInput = FunctionArgs<typeof api.invoices.saveDraft>["draft"];

export type LineForm = {
  /** Only for React: keeps the focus in place when lines move. */
  id: string;
  description: string;
  quantity: string;
  price: string;
  exempt: boolean;
};

export type EditorForm = {
  clientId: Id<"clients"> | undefined;
  issueDate: string;
  supplyDate: string;
  dueDate: string;
  prepaidDate: string;
  currency: Currency;
  rate: string;
  language: DocumentLanguage;
  lines: LineForm[];
  discount: string;
  reference: string;
  notes: string;
  paymentInstructions: string;
  creditReason: string;
  /** Kept in the form, so what was typed is never saved as another kind of document. */
  creditOf: Id<"invoices"> | undefined;
};

export function emptyLine(): LineForm {
  return { id: newKey(), description: "", quantity: "1", price: "", exempt: false };
}

const rateToInput = (rate: number) => String(rate / RATE_SCALE);

export function newForm(company: Company, today: string, clientId?: Id<"clients">): EditorForm {
  const { invoicing } = company;
  return {
    clientId,
    issueDate: today,
    supplyDate: today,
    dueDate: addDays(today, invoicing.termsDays),
    prepaidDate: "",
    currency: invoicing.currency,
    rate: rateToInput(invoicing.usdRate),
    language: invoicing.language,
    lines: [emptyLine()],
    discount: "",
    reference: "",
    notes: "",
    paymentInstructions: invoicing.paymentInstructions ?? "",
    creditReason: "",
    creditOf: undefined,
  };
}

export function formFromDraft(draft: DraftInput, company: Company): EditorForm {
  return {
    clientId: draft.clientId,
    issueDate: draft.issueDate,
    supplyDate: draft.supplyDate,
    dueDate: draft.dueDate ?? "",
    prepaidDate: draft.prepaidDate ?? "",
    currency: draft.currency,
    rate: rateToInput(draft.currency === "USD" ? draft.awgRate : company.invoicing.usdRate),
    language: draft.language,
    lines: draft.lines.map((line) => ({
      id: newKey(),
      description: line.description,
      quantity: String(line.quantityMilli / 1000),
      price: line.unpriced ? "" : centsToInput(line.unitPriceCents),
      exempt: line.taxCategory === "exempt",
    })),
    discount: draft.discountBps ? String(draft.discountBps / 100) : "",
    reference: draft.reference ?? "",
    notes: draft.notes ?? "",
    paymentInstructions: draft.paymentInstructions ?? "",
    creditReason: draft.creditReason ?? "",
    creditOf: draft.creditOf,
  };
}

export function parseRate(rate: string): number | null {
  const value = Number(rate.trim().replace(",", "."));
  const scaled = Math.round(value * RATE_SCALE);
  return scaled >= RATE_SCALE && scaled <= 5 * RATE_SCALE ? scaled : null;
}

const invalidText = (text: string, parse: (text: string) => number | null) =>
  text.trim() !== "" && parse(text) === null;

/** Fields whose text is not a number. An empty one is not wrong yet, only incomplete. */
export const isInvalid = {
  quantity: (text: string) => invalidText(text, parseQuantity),
  price: (text: string) => invalidText(text, parseMoney),
  discount: (text: string) => invalidText(text, parsePercent),
  rate: (text: string) => parseRate(text) === null,
  /** A line whose amount is above the largest one allowed. */
  amount: (line: LineForm) => !withinLimit([toLine(line)]),
};

/** The same form in another currency, with its prices converted at its rate. */
export function convertPrices(form: EditorForm, to: Currency): EditorForm {
  const awgRate = parseRate(form.rate);
  if (awgRate === null) return form;
  const lines = form.lines.map((line) => {
    const cents = parseMoney(line.price);
    if (cents === null) return line;
    return { ...line, price: centsToInput(convert(cents, form.currency, to, awgRate)) };
  });
  return { ...form, currency: to, lines };
}

export function hasInvalidNumber(form: EditorForm): boolean {
  return (
    form.lines.some(
      (line) =>
        isInvalid.quantity(line.quantity) || isInvalid.price(line.price) || isInvalid.amount(line),
    ) ||
    isInvalid.discount(form.discount) ||
    (form.currency === "USD" && isInvalid.rate(form.rate))
  );
}

/** Every line is fine, but together they are above the largest amount allowed. */
export function isTotalTooLarge(form: EditorForm): boolean {
  return !withinLimit(form.lines.map(toLine));
}

export function toLine(line: LineForm): Line {
  return {
    description: line.description,
    quantityMilli: parseQuantity(line.quantity) ?? 0,
    unitPriceCents: parseMoney(line.price) ?? 0,
    unpriced: line.price.trim() === "" ? true : undefined,
    taxCategory: line.exempt ? "exempt" : "taxable",
  };
}

export function toDraft(form: EditorForm, company: Company): DraftInput {
  return {
    clientId: form.clientId,
    issueDate: form.issueDate,
    supplyDate: form.supplyDate,
    dueDate: form.dueDate || undefined,
    prepaidDate: form.prepaidDate || undefined,
    currency: form.currency,
    awgRate:
      form.currency === "USD" ? (parseRate(form.rate) ?? company.invoicing.usdRate) : RATE_SCALE,
    language: form.language,
    lines: form.lines.map(toLine),
    discountBps: parsePercent(form.discount) ?? 0,
    reference: form.reference || undefined,
    notes: form.notes || undefined,
    paymentInstructions: form.paymentInstructions || undefined,
    creditReason: form.creditReason || undefined,
    creditOf: form.creditOf,
  };
}

/** The document the draft would become if it were issued now. */
export function toDocument(
  draft: DraftInput,
  company: Company,
  client: ClientSnapshot | null | undefined,
  creditOfNumber: string | undefined,
): InvoiceDocument {
  return {
    ...draft,
    kind: draft.creditOf ? "credit" : "invoice",
    issuer: company.issuer,
    client: client ?? { name: "", address: "" },
    totals: computeTotals(draft.lines, draft.discountBps),
    footer: company.invoicing.footer,
    creditOfNumber,
    branding: company.branding,
  };
}
