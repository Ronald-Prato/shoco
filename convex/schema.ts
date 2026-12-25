import {
  vBranding,
  vClientSnapshot,
  vCurrency,
  vDocumentKind,
  vDocumentLanguage,
  vInvoiceStatus,
  vIssuer,
  vLine,
  vPaymentMethod,
  vTaxBasis,
  vTaxCategory,
  vTaxRegime,
  vTotals,
} from "../shared/invoice/model";
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const vLogo = v.object({
  storageId: v.id("_storage"),
  width: v.number(),
  height: v.number(),
});

export const vInvoicing = v.object({
  prefix: v.string(),
  creditPrefix: v.string(),
  termsDays: v.number(),
  currency: vCurrency,
  language: vDocumentLanguage,
  usdRate: v.number(),
  paymentInstructions: v.optional(v.string()),
  footer: v.optional(v.string()),
});

export const vTaxSettings = v.object({ regime: vTaxRegime, basis: vTaxBasis });

export const vPaymentKind = v.union(
  v.literal("payment"),
  v.literal("refund"),
  /** No money moved: a credit note changed how much of what was paid is taxable. */
  v.literal("adjustment"),
);

export const vEventType = v.union(
  v.literal("issued"),
  /** Handed to WhatsApp, the mail app or the share sheet. Whether it was sent is not known. */
  v.literal("handedOff"),
  v.literal("shared"),
  v.literal("unshared"),
  v.literal("payment"),
  v.literal("refund"),
  v.literal("paymentRemoved"),
  v.literal("credited"),
);

export default defineSchema({
  users: defineTable({
    email: v.optional(v.string()),
    name: v.optional(v.string()),
    picture: v.optional(v.string()),
  }),

  /** Which version of each legal document a user accepted, and when. */
  consents: defineTable({
    userId: v.id("users"),
    document: v.literal("terms"),
    version: v.string(),
    acceptedAt: v.number(),
  }).index("by_user", ["userId", "document", "version"]),

  companies: defineTable({
    ownerId: v.id("users"),
    issuer: vIssuer,
    logo: v.optional(vLogo),
    branding: vBranding,
    invoicing: vInvoicing,
    tax: vTaxSettings,
    /** Earlier settings, each up to and including a month. See shared/tax.ts. */
    taxHistory: v.array(vTaxSettings.extend({ until: v.string() })),
    /** Consecutive numbering, as article 48(4)(a) requires. Moves only when a document is issued. */
    nextInvoice: v.number(),
    nextCredit: v.number(),
    lastInvoiceDate: v.optional(v.string()),
    lastCreditDate: v.optional(v.string()),
  }).index("by_owner", ["ownerId"]),

  clients: defineTable({
    companyId: v.id("companies"),
    name: v.string(),
    address: v.string(),
    email: v.optional(v.string()),
    phone: v.optional(v.string()),
    taxId: v.optional(v.string()),
    archived: v.boolean(),
  })
    .index("by_company", ["companyId", "archived", "name"])
    .searchIndex("search_name", { searchField: "name", filterFields: ["companyId", "archived"] }),

  items: defineTable({
    companyId: v.id("companies"),
    description: v.string(),
    unitPriceCents: v.number(),
    taxCategory: vTaxCategory,
    archived: v.boolean(),
  })
    .index("by_company", ["companyId", "archived", "description"])
    .searchIndex("search_description", {
      searchField: "description",
      filterFields: ["companyId", "archived"],
    }),

  /** Invoices and credit notes. Everything printed on them is frozen when issued. */
  invoices: defineTable({
    companyId: v.id("companies"),
    /** Made by the client before the first save, so repeated saves hit the same draft. */
    key: v.string(),
    kind: vDocumentKind,
    status: vInvoiceStatus,

    clientId: v.optional(v.id("clients")),
    issueDate: v.string(),
    supplyDate: v.string(),
    dueDate: v.optional(v.string()),
    prepaidDate: v.optional(v.string()),
    currency: vCurrency,
    awgRate: v.number(),
    language: vDocumentLanguage,
    lines: v.array(vLine),
    discountBps: v.number(),
    totals: vTotals,
    reference: v.optional(v.string()),
    notes: v.optional(v.string()),
    paymentInstructions: v.optional(v.string()),
    creditOf: v.optional(v.object({ invoiceId: v.id("invoices"), number: v.string() })),
    creditReason: v.optional(v.string()),

    number: v.optional(v.string()),
    issuedAt: v.optional(v.number()),
    client: v.optional(vClientSnapshot),
    issuer: v.optional(vIssuer),
    branding: v.optional(vBranding),
    logo: v.optional(vLogo),
    footer: v.optional(v.string()),
    pdfId: v.optional(v.id("_storage")),

    paidCents: v.number(),
    creditedCents: v.number(),
    creditedTaxableCents: v.number(),
    shareToken: v.optional(v.string()),
    searchText: v.string(),
  })
    .index("by_company", ["companyId"])
    .index("by_company_key", ["companyId", "key"])
    .index("by_company_number", ["companyId", "number"])
    .index("by_company_status_due", ["companyId", "status", "dueDate"])
    .index("by_company_issue_date", ["companyId", "issueDate"])
    .index("by_client", ["clientId"])
    .index("by_credited_invoice", ["creditOf.invoiceId"])
    .index("by_logo", ["logo.storageId"])
    .index("by_share_token", ["shareToken"])
    .index("by_pdf", ["pdfId", "issuedAt"])
    .searchIndex("search_text", {
      searchField: "searchText",
      filterFields: ["companyId", "status"],
    }),

  payments: defineTable({
    companyId: v.id("companies"),
    invoiceId: v.id("invoices"),
    /** Made by the client, so a retried request records the payment once. */
    requestId: v.string(),
    kind: vPaymentKind,
    date: v.string(),
    /** Negative for refunds. */
    amountCents: v.number(),
    /** The same amount in florins, and its taxable part, as reported to DIMP. */
    awgCents: v.number(),
    awgTaxableCents: v.number(),
    method: v.optional(vPaymentMethod),
    reference: v.optional(v.string()),
  })
    .index("by_invoice", ["invoiceId"])
    .index("by_request", ["companyId", "requestId"])
    .index("by_company_date", ["companyId", "date"]),

  /** What happened to each document, for its timeline and for inspection. */
  events: defineTable({
    companyId: v.id("companies"),
    invoiceId: v.id("invoices"),
    userId: v.id("users"),
    type: vEventType,
    amountCents: v.optional(v.number()),
    detail: v.optional(v.string()),
  })
    .index("by_invoice", ["invoiceId"])
    .index("by_company", ["companyId"]),

  /** Running totals in florins, one per company and month, kept by lib/ledger.ts. */
  months: defineTable({
    companyId: v.id("companies"),
    month: v.string(),
    invoicedCents: v.number(),
    invoicedTaxableCents: v.number(),
    collectedCents: v.number(),
    collectedTaxableCents: v.number(),
  }).index("by_company_month", ["companyId", "month"]),
});
