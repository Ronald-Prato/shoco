/** What the editor holds: text exactly as typed, turned into numbers when it is saved. */
import type { FunctionArgs } from "convex/server";
import type { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { addDays, isIsoDate } from "@shared/dates";
import {
  awgRateOf,
  type ClientSnapshot,
  type Currency,
  type DocumentLanguage,
  type InvoiceDocument,
  type Line,
} from "@shared/invoice/model";
import { computeTotals, creditedFlorins, withinLimit } from "@shared/invoice/totals";
import {
  BPS_SCALE,
  centsToInput,
  convert,
  type NumberLocale,
  parseMoney,
  parsePercent,
  parseQuantity,
  QUANTITY_SCALE,
  tidy,
  toInput,
} from "@shared/money";
import type { Company } from "@/features/company/CompanyContext";
import { newKey } from "@/lib/key";
import { UNFINISHED_DATE } from "@/ui/DateField.types";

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
  /** The language its numbers are typed in, even if the app changes to another later. */
  locale: NumberLocale;
  clientId: Id<"clients"> | undefined;
  issueDate: string;
  /** The last complete one: the days to pay count from it while another is typed. */
  lastIssueDate: string;
  supplyDate: string;
  dueDate: string;
  /** Null if nothing was paid before the invoice date. Empty until the day is known. */
  prepaidDate: string | null;
  currency: Currency;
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

export function newForm(
  company: Company,
  today: string,
  locale: NumberLocale,
  clientId?: Id<"clients">,
): EditorForm {
  const { invoicing } = company;
  return {
    locale,
    clientId,
    issueDate: today,
    lastIssueDate: today,
    supplyDate: today,
    dueDate: addDays(today, invoicing.termsDays),
    prepaidDate: null,
    currency: invoicing.currency,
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

export function formFromDraft(draft: DraftInput, locale: NumberLocale): EditorForm {
  return {
    locale,
    clientId: draft.clientId,
    issueDate: draft.issueDate,
    lastIssueDate: draft.issueDate,
    supplyDate: draft.supplyDate,
    dueDate: draft.dueDate ?? "",
    prepaidDate: draft.prepaidDate ?? null,
    currency: draft.currency,
    language: draft.language,
    lines: draft.lines.map((line) => ({
      id: newKey(),
      description: line.description,
      quantity: toInput(line.quantityMilli, QUANTITY_SCALE, locale),
      price: line.unpriced ? "" : centsToInput(line.unitPriceCents, locale),
      exempt: line.taxCategory === "exempt",
    })),
    discount: draft.discountBps ? toInput(draft.discountBps, BPS_SCALE / 100, locale) : "",
    reference: draft.reference ?? "",
    notes: draft.notes ?? "",
    paymentInstructions: draft.paymentInstructions ?? "",
    creditReason: draft.creditReason ?? "",
    creditOf: draft.creditOf,
  };
}

/** The same form for someone who writes numbers another way: they still say the same. */
export function inLocale(form: EditorForm, locale: NumberLocale): EditorForm {
  const { locale: from, lines, discount } = form;
  if (from === locale) return form;
  return {
    ...form,
    locale,
    lines: lines.map((line) => tidyLine(line, from, locale)),
    discount: tidyDiscount(discount, locale),
  };
}

/** The same form in another currency, with its prices converted. */
export function convertPrices(form: EditorForm, to: Currency, awgRate: number): EditorForm {
  const { locale } = form;
  const lines = form.lines.map((line) => {
    const cents = parseMoney(line.price);
    if (cents === null) return line;
    return { ...line, price: centsToInput(convert(cents, form.currency, to, awgRate), locale) };
  });
  return { ...form, currency: to, lines };
}

type InvalidNumber = {
  field: "quantity" | "unitPrice" | "discount";
  /** From zero, for a field of a line. */
  line?: number;
  /** It can be read, but the amount of its line is above the largest one allowed. */
  tooLarge?: boolean;
};

/** An empty text is not wrong yet, only incomplete. */
const unreadable = (text: string, parse: (text: string) => number | null) =>
  text.trim() !== "" && parse(text) === null;

export function invalidNumbers(form: EditorForm): InvalidNumber[] {
  const invalid: InvalidNumber[] = [];
  const { locale } = form;
  form.lines.forEach((line, index) => {
    if (unreadable(line.quantity, (text) => parseQuantity(text, locale)))
      invalid.push({ field: "quantity", line: index });
    if (unreadable(line.price, parseMoney)) invalid.push({ field: "unitPrice", line: index });
    else if (!withinLimit([toLine(line, locale)])) {
      invalid.push({ field: "unitPrice", line: index, tooLarge: true });
    }
  });
  if (unreadable(form.discount, parsePercent)) invalid.push({ field: "discount" });
  return invalid;
}

/** Every line is fine, but together they are above the largest amount allowed. */
export function isTotalTooLarge(form: EditorForm): boolean {
  return !withinLimit(linesOf(form));
}

const datesOf = ({ issueDate, supplyDate, dueDate, prepaidDate }: EditorForm) => [
  issueDate,
  supplyDate,
  dueDate,
  prepaidDate,
];

/** Some date is still being typed, or was left halfway. */
export function hasUnfinishedDate(form: EditorForm): boolean {
  return datesOf(form).includes(UNFINISHED_DATE);
}

/** Some date is there, but it is not a real one. */
export function hasInvalidDate(form: EditorForm): boolean {
  return datesOf(form).some((date) => date && !isIsoDate(date));
}

export function toLine(line: LineForm, locale: NumberLocale): Line {
  return {
    description: line.description,
    quantityMilli: parseQuantity(line.quantity, locale) ?? 0,
    unitPriceCents: parseMoney(line.price) ?? 0,
    unpriced: line.price.trim() === "" ? true : undefined,
    taxCategory: line.exempt ? "exempt" : "taxable",
  };
}

/** The numbers of a line, written the way they were understood. */
export function tidyLine(
  { quantity, price, ...line }: LineForm,
  from: NumberLocale,
  to = from,
): LineForm {
  return {
    ...line,
    quantity: tidy(
      quantity,
      (text) => parseQuantity(text, from),
      (milli) => toInput(milli, QUANTITY_SCALE, to),
    ),
    price: tidy(price, parseMoney, (cents) => centsToInput(cents, to)),
  };
}

export const tidyDiscount = (discount: string, locale: NumberLocale) =>
  tidy(discount, parsePercent, (bps) => toInput(bps, BPS_SCALE / 100, locale));

const linesOf = ({ lines, locale }: EditorForm) => lines.map((line) => toLine(line, locale));

export function toDraft(form: EditorForm): DraftInput {
  return {
    clientId: form.clientId,
    issueDate: form.issueDate,
    supplyDate: form.supplyDate,
    dueDate: form.dueDate || undefined,
    prepaidDate: form.prepaidDate ?? undefined,
    currency: form.currency,
    language: form.language,
    lines: linesOf(form),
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
  credited: { number: string; creditedCents: number } | null,
): InvoiceDocument {
  const awgRate = awgRateOf(draft.currency);
  const totals = computeTotals(draft.lines, draft.discountBps);
  return {
    ...draft,
    awgRate,
    kind: draft.creditOf ? "credit" : "invoice",
    issuer: company.issuer,
    client: client ?? { name: "", address: "" },
    totals,
    awgCents: credited
      ? creditedFlorins(credited.creditedCents, totals.totalCents, awgRate)
      : undefined,
    footer: company.invoicing.footer,
    creditOfNumber: credited?.number,
    branding: company.branding,
  };
}
