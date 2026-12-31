import { paginationOptsValidator } from "convex/server";
import { type Infer, v } from "convex/values";
import { sameFields } from "../shared/changes";
import { addDays, isIsoDate, monthOf, todayInAruba } from "../shared/dates";
import {
  blockers,
  checkDocument,
  dueDateFrom,
  misstatesAdvance,
} from "../shared/invoice/compliance";
import { DOCUMENT_LABELS } from "../shared/invoice/labels";
import { LIMITS } from "../shared/limits";
import {
  awgRateOf,
  type InvoiceDocument,
  type InvoiceStatus,
  type Reviewed,
  vCurrency,
  vDocumentLanguage,
  vInvoiceStatus,
  vLine,
  vReviewed,
  vReviewedReplacement,
} from "../shared/invoice/model";
import {
  balanceOf,
  computeTotals,
  type Creditable,
  creditedFlorins,
  creditProblem,
  formatNumber,
} from "../shared/invoice/totals";
import { summarizeInvoices } from "../shared/invoice/sales";
import { toAwg } from "../shared/money";
import { MAX_SPAN_DAYS, spanDays } from "../shared/receipt/sales";
import { saleMonthsOn, taxDateOf } from "../shared/tax";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { documentOf, logoView, searchTextOf } from "./lib/documents";
import { fail } from "./lib/errors";
import {
  companyMutation,
  type CompanyMutationCtx,
  companyQuery,
  type CompanyQueryCtx,
  getOwned,
} from "./lib/functions";
import * as input from "./lib/input";
import { addEntries, addToMonth, listEntries, removeEntries, trackOwed } from "./lib/ledger";
import { limit } from "./lib/limits";
import { vReceived } from "./payments";

export const vDraftInput = v.object({
  clientId: v.optional(v.id("clients")),
  issueDate: v.string(),
  supplyDate: v.string(),
  dueDate: v.optional(v.string()),
  prepaidDate: v.optional(v.string()),
  currency: vCurrency,
  language: vDocumentLanguage,
  lines: v.array(vLine),
  discountBps: v.number(),
  reference: v.optional(v.string()),
  notes: v.optional(v.string()),
  paymentInstructions: v.optional(v.string()),
  creditReason: v.optional(v.string()),
  /** The invoice that a credit note corrects. Without it, the draft is an invoice. */
  creditOf: v.optional(v.id("invoices")),
});
type DraftInput = Infer<typeof vDraftInput>;

function balance(invoice: Doc<"invoices">): number {
  if (invoice.kind === "credit" || invoice.status === "draft") return 0;
  return balanceOf({
    totalCents: invoice.totals.totalCents,
    paidCents: invoice.paidCents,
    creditedCents: invoice.creditedCents,
  });
}

async function findByKey(ctx: CompanyQueryCtx, key: string): Promise<Doc<"invoices"> | null> {
  return await ctx.db
    .query("invoices")
    .withIndex("by_company_key", (q) => q.eq("companyId", ctx.company._id).eq("key", key))
    .unique();
}

/**
 * Where to look for a document number, whole or only its start. Null for any other text.
 * What counts as a number is taken from the documents there are, not from the settings:
 * a prefix may have changed since.
 */
async function numberStart(ctx: CompanyQueryCtx, term: string): Promise<string | null> {
  const start = term.toLowerCase();
  if (!/\d/.test(start)) return null;
  if (await numberedFrom(ctx, start).first()) return start;
  // One that does not exist, with a prefix that was used.
  const prefix = start.replace(/\d+$/, "");
  const alike = prefix && prefix !== start && (await numberedFrom(ctx, prefix).first());
  return alike && /^\d+$/.test(alike.numberKey?.slice(prefix.length) ?? "") ? start : null;
}

function numberedFrom(ctx: CompanyQueryCtx, start: string) {
  return ctx.db
    .query("invoices")
    .withIndex("by_company_number", (q) =>
      q.eq("companyId", ctx.company._id).gte("numberKey", start).lt("numberKey", `${start}\uffff`),
    );
}

async function summary(ctx: CompanyQueryCtx, invoice: Doc<"invoices">) {
  const client =
    invoice.client ??
    (invoice.clientId ? await ctx.db.get("clients", invoice.clientId) : undefined);
  return {
    _id: invoice._id,
    key: invoice.key,
    kind: invoice.kind,
    status: invoice.status,
    number: invoice.number ?? null,
    clientName: client?.name ?? null,
    /** Tells apart two drafts for the same client. */
    subject: invoice.reference ?? (invoice.lines[0]?.description || null),
    issueDate: invoice.issueDate,
    dueDate: invoice.dueDate ?? null,
    currency: invoice.currency,
    totalCents: invoice.totals.totalCents,
    balanceCents: balance(invoice),
  };
}

export const list = companyQuery({
  args: {
    search: v.string(),
    status: v.optional(vInvoiceStatus),
    /** With status "open": only invoices due before this date. */
    dueBefore: v.optional(v.string()),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, { search, status, dueBefore, paginationOpts }) => {
    const companyId = ctx.company._id;
    const invoices = ctx.db.query("invoices");
    const term = search.trim();
    const number = await numberStart(ctx, term);
    const page = await (
      number
        ? numberedFrom(ctx, number).filter((q) =>
            q.and(
              status ? q.eq(q.field("status"), status) : true,
              dueBefore
                ? q.and(q.gt(q.field("dueDate"), ""), q.lt(q.field("dueDate"), dueBefore))
                : true,
            ),
          )
        : term
          ? invoices
              .withSearchIndex("search_text", (q) => {
                const mine = q.search("searchText", term).eq("companyId", companyId);
                return status ? mine.eq("status", status) : mine;
              })
              .filter((q) =>
                dueBefore
                  ? q.and(q.gt(q.field("dueDate"), ""), q.lt(q.field("dueDate"), dueBefore))
                  : true,
              )
          : status && dueBefore
            ? invoices.withIndex("by_company_status_due", (q) =>
                q
                  .eq("companyId", companyId)
                  .eq("status", status)
                  .gt("dueDate", "")
                  .lt("dueDate", dueBefore),
              )
            : status
              ? invoices
                  .withIndex("by_company_status_due", (q) =>
                    q.eq("companyId", companyId).eq("status", status),
                  )
                  .order("desc")
              : invoices.withIndex("by_company", (q) => q.eq("companyId", companyId)).order("desc")
    ).paginate(paginationOpts);
    return { ...page, page: await Promise.all(page.page.map((row) => summary(ctx, row))) };
  },
});

export const listByClient = companyQuery({
  args: { clientId: v.id("clients"), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { clientId, paginationOpts }) => {
    await getOwned(ctx, "clients", clientId);
    const page = await ctx.db
      .query("invoices")
      .withIndex("by_client", (q) => q.eq("clientId", clientId))
      .order("desc")
      .paginate(paginationOpts);
    return { ...page, page: await Promise.all(page.page.map((row) => summary(ctx, row))) };
  },
});

/** The day of the earliest payment that is recorded. */
async function firstPaidOn(ctx: CompanyQueryCtx, invoiceId: Id<"invoices">) {
  const first = await ctx.db
    .query("payments")
    .withIndex("by_invoice_date", (q) => q.eq("invoiceId", invoiceId))
    .filter((q) => q.eq(q.field("kind"), "payment"))
    .first();
  return first?.date ?? null;
}

export const get = companyQuery({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    // The id comes from the address bar, so a mistyped one means "not found", not a crash.
    const id = ctx.db.normalizeId("invoices", args.id);
    const invoice = id && (await ctx.db.get("invoices", id));
    if (!invoice || invoice.companyId !== ctx.company._id) return null;
    return {
      ...(await summary(ctx, invoice)),
      document: await documentOf(ctx, invoice, ctx.company),
      logo: await logoView(ctx, invoice.logo),
      clientId: invoice.clientId ?? null,
      creditOf: invoice.creditOf ?? null,
      replacedBy: invoice.replacedBy ?? null,
      issuedAt: invoice.issuedAt ?? null,
      paidCents: invoice.paidCents,
      creditedCents: invoice.creditedCents,
      firstPaidOn: await firstPaidOn(ctx, invoice._id),
      shareToken: invoice.shareToken ?? null,
      pdfUrl: invoice.pdfId ? await ctx.storage.getUrl(invoice.pdfId) : null,
    };
  },
});

/** The credit notes of an invoice, drafts included, newest first. */
export const listCredits = companyQuery({
  args: { id: v.id("invoices"), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { id, paginationOpts }) => {
    await getOwned(ctx, "invoices", id);
    const page = await ctx.db
      .query("invoices")
      .withIndex("by_credited_invoice", (q) => q.eq("creditOf.invoiceId", id))
      .order("desc")
      .paginate(paginationOpts);
    return { ...page, page: await Promise.all(page.page.map((row) => summary(ctx, row))) };
  },
});

/** What happened to a document, newest first. */
export const listEvents = companyQuery({
  args: { id: v.id("invoices"), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { id, paginationOpts }) => {
    await getOwned(ctx, "invoices", id);
    const page = await ctx.db
      .query("events")
      .withIndex("by_invoice", (q) => q.eq("invoiceId", id))
      .order("desc")
      .paginate(paginationOpts);
    return {
      ...page,
      page: page.page.map(({ _id, _creationTime, type, amountCents, detail }) => ({
        _id,
        at: _creationTime,
        type,
        amountCents: amountCents ?? null,
        detail: detail ?? null,
      })),
    };
  },
});

function creditableOf({
  totals,
  creditedCents,
  creditedTaxableCents,
}: Doc<"invoices">): Creditable {
  return {
    totalCents: totals.totalCents - creditedCents,
    taxableCents: totals.taxableCents - creditedTaxableCents,
    exemptCents: totals.exemptCents - (creditedCents - creditedTaxableCents),
  };
}

/** Names one exact state of one draft. A draft that was deleted and made again is another. */
const versionOf = ({ _id, revision }: Pick<Doc<"invoices">, "_id" | "revision">) =>
  `${_id}:${revision}`;

/** The saved draft behind an editor, or null before its first save. */
export const draft = companyQuery({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    const invoice = await findByKey(ctx, key);
    if (!invoice) return null;
    return {
      _id: invoice._id,
      status: invoice.status,
      version: versionOf(invoice),
      input: {
        clientId: invoice.clientId,
        issueDate: invoice.issueDate,
        supplyDate: invoice.supplyDate,
        dueDate: invoice.dueDate,
        prepaidDate: invoice.prepaidDate,
        currency: invoice.currency,
        language: invoice.language,
        lines: invoice.lines,
        discountBps: invoice.discountBps,
        reference: invoice.reference,
        notes: invoice.notes,
        paymentInstructions: invoice.paymentInstructions,
        creditReason: invoice.creditReason,
        creditOf: invoice.creditOf?.invoiceId,
      } satisfies DraftInput,
    };
  },
});

/** An issued invoice of the company, which a credit note may correct. */
async function getCredited(ctx: CompanyQueryCtx, id: Id<"invoices">) {
  const invoice = await getOwned(ctx, "invoices", id);
  const { number, client } = invoice;
  if (invoice.kind !== "invoice" || !number || !client) fail("notIssued");
  return { ...invoice, number, client };
}
type Credited = Awaited<ReturnType<typeof getCredited>>;

/** What an editor needs to know about the invoice that its credit note corrects. */
export const credited = companyQuery({
  args: { id: v.id("invoices") },
  handler: async (ctx, { id }) => {
    const invoice = await getCredited(ctx, id);
    return {
      number: invoice.number,
      issueDate: invoice.issueDate,
      client: invoice.client,
      creditedCents: invoice.creditedCents,
      /** The most a credit note may still take off the invoice. */
      creditable: creditableOf(invoice),
    };
  },
});

/**
 * What a credit note takes from its invoice, whatever the draft says: made out to
 * whoever the invoice named, in the same money, whatever changed since.
 */
function fromCredited({ _id, number, client, clientId, currency, awgRate }: Credited) {
  return { creditOf: { invoiceId: _id, number }, client, clientId, currency, awgRate };
}

/** `base` is the version the changes were made on, or null for a new draft. */
async function writeDraft(
  ctx: CompanyMutationCtx,
  { key, draft, base }: { key: string; draft: DraftInput; base: string | null },
): Promise<{ _id: Id<"invoices">; revision: number }> {
  const existing = await findByKey(ctx, input.clientKey(key));
  if (existing && existing.status !== "draft") fail("notDraft");
  if ((existing && versionOf(existing)) !== base) fail("draftChanged");
  // A draft never turns from a credit note into an invoice, or the other way around.
  if (existing && existing.creditOf?.invoiceId !== draft.creditOf) fail("invalidInput", "creditOf");
  const original = draft.creditOf && (await getCredited(ctx, draft.creditOf));
  const client =
    original?.client ??
    (draft.clientId ? await getOwned(ctx, "clients", draft.clientId) : undefined);
  const lines = input.lines(draft.lines);
  const discountBps = input.discount(draft.discountBps);
  const revision = (existing?.revision ?? 0) + 1;
  const fields = {
    revision,
    clientId: draft.clientId,
    issueDate: input.draftDate(draft.issueDate, "issueDate"),
    supplyDate: input.draftDate(draft.supplyDate, "supplyDate"),
    dueDate: draft.dueDate ? input.date(draft.dueDate, "dueDate") : undefined,
    prepaidDate:
      draft.prepaidDate === undefined
        ? undefined
        : input.draftDate(draft.prepaidDate, "prepaidDate"),
    currency: draft.currency,
    awgRate: awgRateOf(draft.currency),
    language: draft.language,
    lines,
    discountBps,
    totals: computeTotals(lines, discountBps),
    reference: input.optional(draft.reference, "reference", LIMITS.reference),
    notes: input.optional(draft.notes, "notes", LIMITS.text),
    paymentInstructions: input.optional(
      draft.paymentInstructions,
      "paymentInstructions",
      LIMITS.text,
    ),
    creditReason: input.optional(draft.creditReason, "creditReason", LIMITS.creditReason),
    searchText: searchTextOf(client?.name, { reference: draft.reference }),
    ...(original ? fromCredited(original) : {}),
  };
  if (existing) {
    await ctx.db.patch("invoices", existing._id, fields);
    return { _id: existing._id, revision };
  }
  const _id = await ctx.db.insert("invoices", {
    companyId: ctx.company._id,
    key,
    kind: original ? "credit" : "invoice",
    status: "draft",
    paidCents: 0,
    creditedCents: 0,
    creditedTaxableCents: 0,
    ...fields,
  });
  return { _id, revision };
}

const vBase = v.union(v.string(), v.null());
const vDraftSave = { key: v.string(), draft: vDraftInput, base: vBase };

/** Returns the new version, to base the next changes on. */
export const saveDraft = companyMutation({
  args: vDraftSave,
  returns: v.string(),
  handler: async (ctx, args) => {
    await limit(ctx, "saveDraft", ctx.company._id);
    return versionOf(await writeDraft(ctx, args));
  },
});

export const deleteDraft = companyMutation({
  args: { key: v.string(), base: vBase },
  returns: v.null(),
  handler: async (ctx, { key, base }) => {
    const invoice = await findByKey(ctx, key);
    if (!invoice) return null;
    if (invoice.status !== "draft") fail("notDraft");
    if (versionOf(invoice) !== base) fail("draftChanged");
    await ctx.db.delete("invoices", invoice._id);
    return null;
  },
});

function nextNumber({ invoicing, nextCredit, nextInvoice }: Doc<"companies">, credit: boolean) {
  return credit
    ? formatNumber(invoicing.creditPrefix, nextCredit)
    : formatNumber(invoicing.prefix, nextInvoice);
}

type FlorinsInvoiced = { awgCents: number; awgTaxableCents: number };

/** Moves the counter on. It changes in the same transaction as the document. */
async function takeNumber(ctx: CompanyMutationCtx, invoice: Doc<"invoices">): Promise<void> {
  const { company } = ctx;
  const credit = invoice.kind === "credit";
  const sequence = credit ? company.nextCredit : company.nextInvoice;
  const lastDate = credit ? company.lastCreditDate : company.lastInvoiceDate;
  const latest = lastDate && lastDate > invoice.issueDate ? lastDate : invoice.issueDate;
  await ctx.db.patch(
    "companies",
    company._id,
    credit
      ? { nextCredit: sequence + 1, lastCreditDate: latest }
      : { nextInvoice: sequence + 1, lastInvoiceDate: latest },
  );
}

/**
 * Applies an issued credit note to the invoice it corrects. Returns what it takes off
 * the florins invoiced: the difference between two running totals, so all the credit
 * notes of an invoice together take off exactly what it added.
 */
async function applyCredit(
  ctx: CompanyMutationCtx,
  credit: Doc<"invoices">,
  original: Doc<"invoices">,
  number: string,
): Promise<FlorinsInvoiced> {
  const left = creditableOf(original);
  const problem = creditProblem(credit.totals, left);
  if (problem) fail(problem);
  // Within the rounding that creditProblem allows, never beyond what the invoice had.
  const taxable = Math.min(
    left.taxableCents,
    Math.max(credit.totals.taxableCents, credit.totals.totalCents - left.exemptCents),
  );
  await addEntries(ctx, original, [
    {
      requestId: credit.key,
      kind: "credit",
      date: credit.issueDate,
      amountCents: 0,
      creditedCents: credit.totals.totalCents,
      creditedTaxableCents: taxable,
      reference: number,
    },
  ]);
  await ctx.db.insert("events", {
    companyId: ctx.company._id,
    invoiceId: original._id,
    userId: ctx.userId,
    type: "credited",
    amountCents: credit.totals.totalCents,
    detail: number,
  });
  const { creditedCents, creditedTaxableCents, awgRate } = original;
  return {
    awgCents: -creditedFlorins(creditedCents, credit.totals.totalCents, awgRate),
    awgTaxableCents: -creditedFlorins(creditedTaxableCents, taxable, awgRate),
  };
}

function wasReviewed(
  document: InvoiceDocument,
  logo: Doc<"companies">["logo"],
  reviewed: Reviewed,
): boolean {
  const { number, footer = "" } = document;
  return (
    number === reviewed.number &&
    footer === (reviewed.footer ?? "") &&
    (logo?.storageId ?? null) === reviewed.logoId &&
    sameFields(document.issuer, reviewed.issuer) &&
    sameFields(document.client, reviewed.client) &&
    sameFields(document.branding, reviewed.branding)
  );
}

/**
 * Turns a draft into a legal document: checks it, numbers it and freezes it. `resold`
 * is for one that takes the place of another: the sale already counted in its own
 * month, so the new document and the credit note have to cancel out in this one.
 */
async function issueDraft(
  ctx: CompanyMutationCtx,
  id: Id<"invoices">,
  { reviewed, resold = false }: { reviewed?: Reviewed; resold?: boolean } = {},
): Promise<string> {
  const { company } = ctx;
  const invoice = (await ctx.db.get("invoices", id)) ?? fail("notFound");
  const original = invoice.creditOf && (await getCredited(ctx, invoice.creditOf.invoiceId));
  const number = nextNumber(company, Boolean(original));
  const document = { ...(await documentOf(ctx, invoice, company)), number };
  const now = Date.now();
  const problems = blockers(
    checkDocument(document, {
      today: todayInAruba(now),
      creditedIssueDate: original?.issueDate,
    }),
  );
  if (problems.length > 0) fail("incomplete", problems.map(({ code }) => code).join(","));
  if (reviewed && !wasReviewed(document, company.logo, reviewed)) fail("detailsChanged");

  await takeNumber(ctx, invoice);
  const numberKey = number.toLowerCase();
  const taken = await ctx.db
    .query("invoices")
    .withIndex("by_company_number", (q) =>
      q.eq("companyId", company._id).eq("numberKey", numberKey),
    )
    .first();
  if (taken) fail("numberTaken");

  const status: InvoiceStatus = original ? "issued" : "open";
  const taxDate = original || resold ? invoice.issueDate : taxDateOf(invoice);
  const month = monthOf(taxDate);
  const saleMonth = original?.saleMonth ?? month;
  await ctx.db.patch("invoices", id, {
    status,
    number,
    numberKey,
    taxDate,
    saleMonth,
    issuedAt: now,
    issuer: document.issuer,
    client: document.client,
    branding: document.branding,
    footer: document.footer,
    logo: company.logo,
    searchText: searchTextOf(document.client.name, document),
  });

  const florins = original
    ? await applyCredit(ctx, invoice, original, number)
    : {
        awgCents: toAwg(invoice.totals.totalCents, invoice.awgRate),
        awgTaxableCents: toAwg(invoice.totals.taxableCents, invoice.awgRate),
      };
  await ctx.db.patch("invoices", id, florins);
  await addToMonth(
    ctx,
    company._id,
    { month, saleMonth },
    { invoicedCents: florins.awgCents, invoicedTaxableCents: florins.awgTaxableCents },
  );
  if (!original) await trackOwed(ctx, invoice);

  await ctx.db.insert("events", {
    companyId: company._id,
    invoiceId: id,
    userId: ctx.userId,
    type: "issued",
    amountCents: invoice.totals.totalCents,
  });
  await ctx.scheduler.runAfter(0, internal.pdf.archive, { invoiceId: id, attempt: 1 });
  return number;
}

const vIssued = v.object({ id: v.id("invoices"), number: v.string() });

/** Calling it again returns the same document, so a retry never uses a second number. */
export const issue = companyMutation({
  args: { ...vDraftSave, reviewed: vReviewed },
  returns: vIssued,
  handler: async (ctx, { reviewed, ...args }) => {
    const existing = await findByKey(ctx, args.key);
    if (existing?.number) return { id: existing._id, number: existing.number };
    await limit(ctx, "issue", ctx.company._id);
    const { _id: id } = await writeDraft(ctx, args);
    return { id, number: await issueDraft(ctx, id, { reviewed }) };
  },
});

async function copyLines(
  ctx: MutationCtx,
  source: Doc<"invoices">,
  fields: Pick<Doc<"invoices">, "key" | "kind" | "issueDate" | "supplyDate"> &
    Partial<Doc<"invoices">>,
): Promise<Id<"invoices">> {
  // A copy of an invoice follows its client from now on, whatever the original says.
  const client =
    fields.client ?? (source.clientId ? await ctx.db.get("clients", source.clientId) : null);
  return await ctx.db.insert("invoices", {
    companyId: source.companyId,
    status: "draft",
    revision: 1,
    clientId: source.clientId,
    currency: source.currency,
    awgRate: source.awgRate,
    language: source.language,
    lines: source.lines,
    discountBps: source.discountBps,
    totals: source.totals,
    paymentInstructions: source.paymentInstructions,
    paidCents: 0,
    creditedCents: 0,
    creditedTaxableCents: 0,
    searchText: searchTextOf(client?.name, { reference: fields.reference }),
    ...fields,
  });
}

export const duplicate = companyMutation({
  args: { id: v.id("invoices"), key: v.string() },
  returns: v.null(),
  handler: async (ctx, { id, key }) => {
    const source = await getOwned(ctx, "invoices", id);
    if (source.kind !== "invoice") fail("invalidInput", "kind");
    if (await findByKey(ctx, input.clientKey(key))) return null;
    const today = todayInAruba(Date.now());
    await copyLines(ctx, source, {
      key,
      kind: "invoice",
      issueDate: today,
      supplyDate: today,
      dueDate: addDays(today, ctx.company.invoicing.termsDays),
      notes: source.notes,
    });
    return null;
  },
});

/** Issued invoices are never edited. A credit note, linked to them, corrects them. */
export const startCredit = companyMutation({
  args: { id: v.id("invoices"), key: v.string() },
  returns: v.null(),
  handler: async (ctx, { id, key }) => {
    const source = await getCredited(ctx, id);
    if (source.creditedCents >= source.totals.totalCents) fail("creditTooLarge");
    if (await findByKey(ctx, input.clientKey(key))) return null;
    const today = todayInAruba(Date.now());
    await copyLines(ctx, source, {
      key,
      kind: "credit",
      issueDate: today,
      supplyDate: source.supplyDate,
      ...fromCredited(source),
    });
    return null;
  },
});

/**
 * Corrects an invoice that is wrong about its advance payment: a credit note cancels it
 * and a new invoice takes its place, with everything that was paid. All of it happens
 * or none of it does, so there is never a moment when the client owes both.
 */
export const replace = companyMutation({
  args: {
    id: v.id("invoices"),
    creditKey: v.string(),
    invoiceKey: v.string(),
    /** Received, and not recorded yet. */
    payment: v.optional(vReceived),
    /** What the person agreed to: the day of the first payment, and all that was paid. */
    expected: v.object({ paidOn: v.string(), paidCents: v.number() }),
    reviewed: vReviewedReplacement,
  },
  returns: vIssued,
  handler: async (ctx, { id, creditKey, invoiceKey, payment, expected, reviewed }) => {
    const done = await findByKey(ctx, input.clientKey(invoiceKey));
    if (done?.number) return { id: done._id, number: done.number };
    const source = await getCredited(ctx, id);
    // What is left of it could not be told apart from what was already corrected.
    if (source.creditedCents > 0) fail("creditTooLarge");
    await limit(ctx, "issue", ctx.company._id);

    const today = todayInAruba(Date.now());
    const received = payment && {
      ...input.payment(payment, { today, left: balance(source) }),
      kind: "payment" as const,
    };
    const recorded = await listEntries(ctx, source._id);
    const paidOn = [...recorded, ...(received ? [received] : [])].map(({ date }) => date).sort()[0];
    if (!paidOn || !misstatesAdvance(source, paidOn)) fail("invalidInput", "payment");
    const paidCents = source.paidCents + (received?.amountCents ?? 0);
    if (expected.paidOn !== paidOn || expected.paidCents !== paidCents) fail("paymentsChanged");

    await removeEntries(ctx, source, recorded);
    const dates = { issueDate: today, supplyDate: source.supplyDate };
    const creditId = await copyLines(ctx, source, {
      key: input.clientKey(creditKey),
      kind: "credit",
      ...dates,
      creditReason: DOCUMENT_LABELS[source.language].advanceCorrected,
      ...fromCredited(source),
    });
    const { creditNumber, ...common } = reviewed;
    const seen = { ...common, client: source.client };
    await issueDraft(ctx, creditId, { reviewed: { ...seen, number: creditNumber } });
    const newId = await copyLines(ctx, source, {
      key: invoiceKey,
      kind: "invoice",
      ...dates,
      client: source.client,
      dueDate: dueDateFrom(today, source.dueDate),
      prepaidDate: paidOn < today ? paidOn : undefined,
      reference: source.reference,
      notes: source.notes,
    });
    const number = await issueDraft(ctx, newId, { reviewed: seen, resold: true });

    const replacement = (await ctx.db.get("invoices", newId)) ?? fail("notFound");
    const moved = recorded.map(({ requestId, kind, date, amountCents, method, reference }) => ({
      requestId,
      kind,
      date,
      amountCents,
      method,
      reference,
    }));
    const entries = received ? [...moved, received] : moved;
    await addEntries(ctx, replacement, entries);
    await ctx.db.patch("invoices", source._id, { replacedBy: { invoiceId: newId, number } });
    const event = { companyId: ctx.company._id, userId: ctx.userId };
    await ctx.db.insert("events", {
      ...event,
      invoiceId: source._id,
      type: "replaced",
      detail: number,
    });
    for (const { amountCents } of entries) {
      await ctx.db.insert("events", { ...event, invoiceId: newId, type: "payment", amountCents });
    }
    return { id: newId, number };
  },
});

/**
 * Opens the public link. The device makes the token, so it can hand the address to
 * another app at once: browsers only allow that right after a press.
 */
export const share = companyMutation({
  args: { id: v.id("invoices"), token: v.string() },
  returns: v.null(),
  handler: async (ctx, { id, token }) => {
    const invoice = await getOwned(ctx, "invoices", id);
    if (!invoice.number) fail("notIssued");
    if (invoice.shareToken === token) return null;
    const shareToken = input.shareToken(token);
    const taken = await ctx.db
      .query("invoices")
      .withIndex("by_share_token", (q) => q.eq("shareToken", shareToken))
      .first();
    // Another window opened a link a moment ago, and it may have been sent already.
    if (invoice.shareToken || taken) fail("linkChanged");
    await ctx.db.patch("invoices", id, { shareToken });
    await ctx.db.insert("events", {
      companyId: ctx.company._id,
      invoiceId: id,
      userId: ctx.userId,
      type: "shared",
    });
    return null;
  },
});

export const unshare = companyMutation({
  args: { id: v.id("invoices") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const invoice = await getOwned(ctx, "invoices", id);
    if (!invoice.shareToken) return null;
    await ctx.db.patch("invoices", id, { shareToken: undefined });
    await ctx.db.insert("events", {
      companyId: ctx.company._id,
      invoiceId: id,
      userId: ctx.userId,
      type: "unshared",
    });
    return null;
  },
});

/** Notes that the document was handed to another app: "email", "whatsapp" or "file". */
export const recordHandoff = companyMutation({
  args: {
    id: v.id("invoices"),
    channel: v.union(v.literal("email"), v.literal("whatsapp"), v.literal("file")),
  },
  returns: v.null(),
  handler: async (ctx, { id, channel }) => {
    const invoice = await getOwned(ctx, "invoices", id);
    if (!invoice.number) fail("notIssued");
    await ctx.db.insert("events", {
      companyId: ctx.company._id,
      invoiceId: id,
      userId: ctx.userId,
      type: "handedOff",
      detail: channel,
    });
    return null;
  },
});

/** What was issued with a date in those days, both included, for its PDFs. Drafts are left out. */
export const documents = companyQuery({
  args: { from: v.string(), to: v.string(), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { from, to, paginationOpts }) => {
    if (!isIsoDate(from) || !isIsoDate(to) || from > to) fail("invalidInput");
    const result = await ctx.db
      .query("invoices")
      .withIndex("by_company_issue_date", (q) =>
        q.eq("companyId", ctx.company._id).gte("issueDate", from).lte("issueDate", to),
      )
      .filter((q) => q.neq(q.field("status"), "draft"))
      .paginate(paginationOpts);
    return {
      ...result,
      page: await Promise.all(
        result.page.map(async (invoice) => ({
          document: await documentOf(ctx, invoice, ctx.company),
          logo: await logoView(ctx, invoice.logo),
          pdfUrl: invoice.pdfId ? await ctx.storage.getUrl(invoice.pdfId) : null,
          issuedAt: invoice.issuedAt ?? null,
        })),
      ),
    };
  },
});

/**
 * What was invoiced in a month at most, and the payments that came in, for the dashboard. The
 * same as receipts.sales, so the app can add both up.
 */
export const sales = companyQuery({
  args: { from: v.string(), to: v.string() },
  handler: async (ctx, { from, to }) => {
    if (!isIsoDate(from) || !isIsoDate(to) || from > to) fail("invalidInput");
    if (spanDays({ from, to }) > MAX_SPAN_DAYS) fail("invalidInput");
    const companyId = ctx.company._id;
    const [invoices, payments] = await Promise.all([
      ctx.db
        .query("invoices")
        .withIndex("by_company_issue_date", (q) =>
          q.eq("companyId", companyId).gte("issueDate", from).lte("issueDate", to),
        )
        .filter((q) => q.and(q.neq(q.field("status"), "draft"), q.eq(q.field("kind"), "invoice")))
        .collect(),
      ctx.db
        .query("payments")
        .withIndex("by_company_date", (q) =>
          q.eq("companyId", companyId).gte("date", from).lte("date", to),
        )
        .filter((q) => q.neq(q.field("kind"), "credit"))
        .collect(),
    ]);
    const sold = await Promise.all(
      invoices.map(async (invoice) => ({
        ...invoice,
        client: invoice.client?.name ?? "",
        credits: invoice.creditedCents > 0 ? await creditsOf(ctx, invoice._id) : [],
      })),
    );
    return summarizeInvoices(sold, payments);
  },
});

/** The credit notes of an invoice, without the drafts. */
const creditsOf = (ctx: CompanyQueryCtx, id: Id<"invoices">) =>
  ctx.db
    .query("invoices")
    .withIndex("by_credited_invoice", (q) => q.eq("creditOf.invoiceId", id))
    .filter((q) => q.neq(q.field("status"), "draft"))
    .collect();

/** Documents that count in a month, for sales on the invoice basis. */
export const listByMonth = companyQuery({
  args: { month: v.string(), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { month, paginationOpts }) => {
    const { _id: companyId, tax, taxHistory } = ctx.company;
    const sales = saleMonthsOn("invoice", tax, taxHistory);
    if (sales.length === 0) return { page: [], isDone: true, continueCursor: "" };
    const page = await ctx.db
      .query("invoices")
      .withIndex("by_company_tax_date", (q) =>
        q
          .eq("companyId", companyId)
          .gte("taxDate", `${monthOf(month)}-01`)
          .lte("taxDate", `${monthOf(month)}-31`),
      )
      .filter((q) =>
        q.and(
          q.neq(q.field("status"), "draft"),
          q.or(
            ...sales.map(({ after, until }) =>
              q.and(q.gt(q.field("saleMonth"), after), q.lte(q.field("saleMonth"), until)),
            ),
          ),
        ),
      )
      .paginate(paginationOpts);
    return {
      ...page,
      page: page.page.map((invoice) => {
        const sign = invoice.kind === "credit" ? -1 : 1;
        return {
          _id: invoice._id,
          invoiceId: invoice._id,
          kind: invoice.kind,
          date: invoice.issueDate,
          taxDate: invoice.taxDate ?? invoice.issueDate,
          number: invoice.number ?? "",
          clientName: invoice.client?.name ?? "",
          currency: invoice.currency,
          amountCents: sign * invoice.totals.totalCents,
          awgCents: invoice.awgCents ?? 0,
          awgTaxableCents: invoice.awgTaxableCents ?? 0,
        };
      }),
    };
  },
});
