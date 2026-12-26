/** The invoice vocabulary shared by the backend, the app and the PDF. */
import { type Infer, v } from "convex/values";
import { RATE_SCALE } from "../money";

export const vCurrency = v.union(v.literal("AWG"), v.literal("USD"));
/** Article 48(3) of the general tax ordinance: records in Dutch, Papiamento or English. */
export const vDocumentLanguage = v.union(v.literal("en"), v.literal("nl"), v.literal("pap"));
export const vDocumentKind = v.union(v.literal("invoice"), v.literal("credit"));
export const vTaxCategory = v.union(v.literal("taxable"), v.literal("exempt"));
export const vTaxRegime = v.union(v.literal("standard"), v.literal("small"));
export const vTaxBasis = v.union(v.literal("cash"), v.literal("invoice"));
export const vPaymentMethod = v.union(
  v.literal("bank"),
  v.literal("cash"),
  v.literal("card"),
  v.literal("other"),
);
export const vInvoiceStatus = v.union(
  v.literal("draft"),
  v.literal("open"),
  v.literal("paid"),
  v.literal("credited"),
  /** The business owes money to the customer. */
  v.literal("refund"),
  /** Only for credit notes: they are never paid or credited themselves. */
  v.literal("issued"),
);

export const vLine = v.object({
  description: v.string(),
  quantityMilli: v.number(),
  unitPriceCents: v.number(),
  /** Only in drafts: nobody typed a price yet, which is not the same as free. */
  unpriced: v.optional(v.literal(true)),
  taxCategory: vTaxCategory,
});

export const vTotals = v.object({
  subtotalCents: v.number(),
  discountCents: v.number(),
  totalCents: v.number(),
  taxableCents: v.number(),
  exemptCents: v.number(),
});

export const vIssuer = v.object({
  legalName: v.string(),
  tradeName: v.optional(v.string()),
  address: v.string(),
  persoonsnummer: v.string(),
  kvkNumber: v.optional(v.string()),
  email: v.optional(v.string()),
  phone: v.optional(v.string()),
  website: v.optional(v.string()),
});

export const vClientSnapshot = v.object({
  name: v.string(),
  address: v.string(),
  email: v.optional(v.string()),
  phone: v.optional(v.string()),
  taxId: v.optional(v.string()),
});

export const vBranding = v.object({
  accent: v.string(),
  template: v.union(v.literal("clean"), v.literal("band"), v.literal("classic")),
  font: v.union(v.literal("sans"), v.literal("serif")),
  paper: v.union(v.literal("a4"), v.literal("letter")),
  logoSize: v.union(v.literal("s"), v.literal("m"), v.literal("l")),
  /** Prints "Prices include BBO/BAVP/BAZV". Off until the business confirms it with DIMP. */
  showTaxNote: v.boolean(),
});

export type Currency = Infer<typeof vCurrency>;
export type DocumentLanguage = Infer<typeof vDocumentLanguage>;
export type DocumentKind = Infer<typeof vDocumentKind>;
export type TaxCategory = Infer<typeof vTaxCategory>;
export type TaxRegime = Infer<typeof vTaxRegime>;
export type TaxBasis = Infer<typeof vTaxBasis>;
export type PaymentMethod = Infer<typeof vPaymentMethod>;
export type InvoiceStatus = Infer<typeof vInvoiceStatus>;
export type Line = Infer<typeof vLine>;
export type Totals = Infer<typeof vTotals>;
export type Issuer = Infer<typeof vIssuer>;
export type ClientSnapshot = Infer<typeof vClientSnapshot>;
export type Branding = Infer<typeof vBranding>;

/** Everything needed to draw one document. Frozen when the document is issued. */
export type InvoiceDocument = {
  kind: DocumentKind;
  /** Absent while the document is a draft. */
  number?: string;
  issueDate: string;
  supplyDate: string;
  dueDate?: string;
  /** When something was paid before the invoice date. Empty in a draft that lacks the day. */
  prepaidDate?: string;
  currency: Currency;
  awgRate: number;
  language: DocumentLanguage;
  issuer: Issuer;
  client: ClientSnapshot;
  lines: Line[];
  discountBps: number;
  totals: Totals;
  /** The total in florins as it was reported. Credit notes in parts may round differently. */
  awgCents?: number;
  reference?: string;
  notes?: string;
  paymentInstructions?: string;
  footer?: string;
  creditOfNumber?: string;
  creditReason?: string;
  branding: Branding;
};

/** What the two documents of a replacement take from elsewhere. See `vReviewed`. */
export const vReviewedReplacement = v.object({
  creditNumber: v.string(),
  number: v.string(),
  issuer: vIssuer,
  branding: vBranding,
  logoId: v.union(v.string(), v.null()),
  footer: v.optional(v.string()),
});

/**
 * What a document takes from elsewhere at the moment it is issued. Whoever issues it
 * sends what was on their screen, because another window may be changing it.
 */
export const vReviewed = v.object({
  number: v.string(),
  issuer: vIssuer,
  client: vClientSnapshot,
  branding: vBranding,
  /** Of the stored file, or null without a logo. */
  logoId: v.union(v.string(), v.null()),
  footer: v.optional(v.string()),
});
export type Reviewed = Infer<typeof vReviewed>;

export const DEFAULT_BRANDING: Branding = {
  accent: "#0B6E69",
  template: "clean",
  font: "sans",
  paper: "a4",
  logoSize: "m",
  showTaxNote: false,
};

/** The backend stores nothing bigger, and the app checks it before sending. */
export const MAX_LOGO_BYTES = 1_000_000;

/** The florin has been pegged to the US dollar at 1.79 since 1986. */
export const USD_PEG = 17_900;

/**
 * The rate of a document for its florins, on paper and in the tax report. The tax office
 * always counts a dollar as 1.79 (impuesto.aw/hoeveel-bbo-en-bavp-moet-u-betalen),
 * whatever rate the business uses to set its prices.
 */
export function awgRateOf(currency: Currency): number {
  return currency === "USD" ? USD_PEG : RATE_SCALE;
}
