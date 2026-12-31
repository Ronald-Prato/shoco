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
import { vItemKind } from "../shared/items";
import { vReceiptLine } from "../shared/receipt/model";
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { vUsage } from "./lib/meter";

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
  /** No money moves, but the note may change how much of what was paid is taxable. */
  v.literal("credit"),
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
  v.literal("replaced"),
  v.literal("credited"),
);

export const vNoteStatus = v.union(
  /** One credit is set aside while it is recorded and read. */
  v.literal("open"),
  v.literal("charged"),
  v.literal("free"),
);

export const vNoteOutcome = v.union(
  v.literal("heard"),
  /** It said nothing for a receipt. */
  v.literal("nothing"),
  v.literal("failed"),
  v.literal("cancelled"),
  /** The app never came back to say how it ended. */
  v.literal("lost"),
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

  /** What each account can spend. It has `granted - used` left. See lib/credits.ts. */
  credits: defineTable({
    /** Absent once the account is deleted. */
    userId: v.optional(v.id("users")),
    /** A digest of the Google account, so coming back does not give the first credits again. */
    holder: v.optional(v.string()),
    granted: v.number(),
    /** With those set aside for the notes that are open. */
    used: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_holder", ["holder"]),

  /** Somebody asked for more credits. Open until some are given. */
  creditRequests: defineTable({
    companyId: v.id("companies"),
    userId: v.id("users"),
    /** What was left when they asked. */
    left: v.number(),
    answeredAt: v.optional(v.number()),
  }).index("by_company", ["companyId", "answeredAt"]),

  /** What each voice note used. Never what it said. */
  voiceNotes: defineTable({
    companyId: v.id("companies"),
    userId: v.id("users"),
    /** Made by the app, so a repeated request opens one note. */
    key: v.string(),
    status: vNoteStatus,
    outcome: v.optional(vNoteOutcome),
    /** Set aside while it is open, and then what it cost. */
    credits: v.number(),
    /** When the recording arrived. */
    sentAt: v.optional(v.number()),
    /** Cancelled after it was sent. */
    cancelled: v.optional(v.boolean()),
    /** The live text goes from the app to OpenAI, so the app says how much it was. */
    live: v.optional(
      v.object({
        /** Absent until the app says it. */
        seconds: v.optional(v.number()),
        source: v.optional(v.union(v.literal("openai"), v.literal("app"))),
      }),
    ),
    usage: vUsage,
    /** Counted in its day. Nothing changes after that. */
    finished: v.boolean(),
  })
    .index("by_company", ["companyId"])
    .index("by_company_key", ["companyId", "key"]),

  /** What all the notes of a day used, in UTC as the bills. It outlives the accounts. */
  voiceDays: defineTable({
    day: v.string(),
    notes: v.number(),
    credits: v.number(),
    usage: vUsage,
  }).index("by_day", ["day"]),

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
    /** Businesses from before there were receipts do not have it: they start at 1. */
    nextReceipt: v.optional(v.number()),
    /** The code of the next product or service. Absent until the first one. */
    nextItem: v.optional(v.number()),
    lastInvoiceDate: v.optional(v.string()),
    lastCreditDate: v.optional(v.string()),
  }).index("by_owner", ["ownerId"]),

  clients: defineTable({
    companyId: v.id("companies"),
    name: v.string(),
    /** Of shared/names.ts, to know a client however the name is typed. */
    nameKey: v.string(),
    /** Empty for who was saved from a receipt. Only an invoice needs it. */
    address: v.string(),
    email: v.optional(v.string()),
    phone: v.optional(v.string()),
    taxId: v.optional(v.string()),
    archived: v.boolean(),
  })
    .index("by_company", ["companyId", "archived", "name"])
    .index("by_company_name", ["companyId", "nameKey"])
    .searchIndex("search_name", { searchField: "name", filterFields: ["companyId", "archived"] }),

  /** The inventory: products and services. */
  items: defineTable({
    companyId: v.id("companies"),
    kind: vItemKind,
    /** Consecutive. Given once, and never to anything else. */
    code: v.number(),
    description: v.string(),
    unitPriceCents: v.number(),
    currency: vCurrency,
    taxCategory: vTaxCategory,
    archived: v.boolean(),
    searchText: v.string(),
  })
    .index("by_company", ["companyId", "archived", "code"])
    .index("by_company_kind", ["companyId", "archived", "kind", "code"])
    /** Of shared/items.ts, itemSearchText. */
    .searchIndex("search_text", {
      searchField: "searchText",
      filterFields: ["companyId", "archived", "kind"],
    }),

  /** Invoices and credit notes. Everything printed on them is frozen when issued. */
  invoices: defineTable({
    companyId: v.id("companies"),
    /** Made by the client before the first save, so repeated saves hit the same draft. */
    key: v.string(),
    kind: vDocumentKind,
    status: vInvoiceStatus,
    /** Goes up with every save of a draft. With its id, it tells every version apart. */
    revision: v.number(),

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
    /** The invoice that took the place of this one. */
    replacedBy: v.optional(v.object({ invoiceId: v.id("invoices"), number: v.string() })),
    creditReason: v.optional(v.string()),

    number: v.optional(v.string()),
    /** The number in lower case, to find it however it is typed and to never repeat it. */
    numberKey: v.optional(v.string()),
    issuedAt: v.optional(v.number()),
    /** The day it counts on the invoice basis. See shared/tax.ts, taxDateOf. */
    taxDate: v.optional(v.string()),
    /** The month of the sale. For a credit note, the month of the invoice it corrects. */
    saleMonth: v.optional(v.string()),
    /** What issuing it added to the florins invoiced, and to their taxable part. */
    awgCents: v.optional(v.number()),
    awgTaxableCents: v.optional(v.number()),
    /** Drafts of credit notes have it too: they name who the invoice was made out to. */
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
    .index("by_company_number", ["companyId", "numberKey"])
    .index("by_company_status_due", ["companyId", "status", "dueDate"])
    .index("by_company_issue_date", ["companyId", "issueDate"])
    .index("by_company_tax_date", ["companyId", "taxDate"])
    .index("by_client", ["clientId"])
    .index("by_client_status", ["clientId", "status"])
    .index("by_credited_invoice", ["creditOf.invoiceId"])
    .index("by_logo", ["logo.storageId"])
    .index("by_share_token", ["shareToken"])
    .index("by_pdf", ["pdfId", "issuedAt"])
    /** Of lib/documents.ts, searchTextOf. */
    .searchIndex("search_text", {
      searchField: "searchText",
      filterFields: ["companyId", "status"],
    }),

  /** Sales paid on the spot. Everything printed on them is frozen from the start. */
  receipts: defineTable({
    companyId: v.id("companies"),
    /** Made by the client, so a retried request makes one receipt. */
    key: v.string(),
    number: v.string(),
    issuedAt: v.number(),
    currency: vCurrency,
    language: vDocumentLanguage,
    method: vPaymentMethod,
    /** Only a name, if the business wants it on the receipt. */
    customer: v.optional(v.string()),
    /** Who that is. Absent in the receipts from before clients were saved with them. */
    clientId: v.optional(v.id("clients")),
    lines: v.array(vReceiptLine),
    totalCents: v.number(),
    issuer: vIssuer,
    footer: v.optional(v.string()),
    /** Of the page behind the QR code. Gone once it is turned off. */
    shareToken: v.optional(v.string()),
    voidedAt: v.optional(v.number()),
  })
    .index("by_company", ["companyId"])
    .index("by_company_key", ["companyId", "key"])
    .index("by_company_issued", ["companyId", "issuedAt"])
    .index("by_client", ["clientId"])
    .index("by_share_token", ["shareToken"]),

  /** Everything that changed what an invoice collected, credit notes included. */
  payments: defineTable({
    companyId: v.id("companies"),
    invoiceId: v.id("invoices"),
    /** Made by the client, so a retried request records the payment once. */
    requestId: v.string(),
    kind: vPaymentKind,
    date: v.string(),
    saleMonth: v.string(),
    /** Negative for refunds, zero for credit notes. */
    amountCents: v.number(),
    creditedCents: v.number(),
    creditedTaxableCents: v.number(),
    /** What it adds to the florins collected, and to their taxable part. See lib/ledger.ts. */
    awgCents: v.number(),
    awgTaxableCents: v.number(),
    method: v.optional(vPaymentMethod),
    reference: v.optional(v.string()),
  })
    .index("by_invoice_date", ["invoiceId", "date"])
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

  /**
   * Running totals in florins, kept by lib/ledger.ts: what happened in a month to the
   * sales of another (or the same) one. The basis of the sale month says which count.
   */
  months: defineTable({
    companyId: v.id("companies"),
    month: v.string(),
    saleMonth: v.string(),
    invoicedCents: v.number(),
    invoicedTaxableCents: v.number(),
    collectedCents: v.number(),
    collectedTaxableCents: v.number(),
  }).index("by_company_month", ["companyId", "month", "saleMonth"]),
});
