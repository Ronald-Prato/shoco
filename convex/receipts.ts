/** Receipts for sales paid on the spot. They stand on their own: no ledger. */
import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import { addDays, isIsoDate, startInAruba } from "../shared/dates";
import { vCurrency, vPaymentMethod } from "../shared/invoice/model";
import { LIMITS } from "../shared/limits";
import { formatNumber } from "../shared/invoice/totals";
import {
  RECEIPT_PREFIX,
  type ReceiptDocument,
  receiptTotal,
  totalProblem,
  vReceiptLine,
} from "../shared/receipt/model";
import { MAX_SPAN_DAYS, type Span, spanDays, summarizeSales } from "../shared/receipt/sales";
import type { Doc } from "./_generated/dataModel";
import { clientOrNew } from "./lib/clients";
import { fail } from "./lib/errors";
import {
  companyMutation,
  companyQuery,
  type CompanyQueryCtx,
  getOwned,
  publicQuery,
} from "./lib/functions";
import * as input from "./lib/input";
import { limit } from "./lib/limits";

/** What the receipt prints, except for the address of the QR code: only the app knows it. */
function documentOf(receipt: Doc<"receipts">): Omit<ReceiptDocument, "url"> {
  const { number, issuedAt, currency, language, method, issuer, lines, totalCents } = receipt;
  return {
    number,
    issuedAt,
    currency,
    language,
    method,
    issuer,
    customer: receipt.customer,
    lines,
    totalCents,
    footer: receipt.footer,
    voided: receipt.voidedAt !== undefined,
  };
}

/** What a list says about a receipt. */
const summaryOf = (receipt: Doc<"receipts">) => ({
  _id: receipt._id,
  number: receipt.number,
  issuedAt: receipt.issuedAt,
  currency: receipt.currency,
  totalCents: receipt.totalCents,
  voided: receipt.voidedAt !== undefined,
  customer: receipt.customer ?? null,
  firstLine: receipt.lines[0]?.description ?? "",
  otherLines: receipt.lines.length - 1,
});

/** Newest first. */
export const list = companyQuery({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, { paginationOpts }) => {
    const result = await ctx.db
      .query("receipts")
      .withIndex("by_company", (q) => q.eq("companyId", ctx.company._id))
      .order("desc")
      .paginate(paginationOpts);
    return { ...result, page: result.page.map(summaryOf) };
  },
});

/** Newest first. */
export const listByClient = companyQuery({
  args: { clientId: v.id("clients"), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { clientId, paginationOpts }) => {
    await getOwned(ctx, "clients", clientId);
    const result = await ctx.db
      .query("receipts")
      .withIndex("by_client", (q) => q.eq("clientId", clientId))
      .order("desc")
      .paginate(paginationOpts);
    return { ...result, page: result.page.map(summaryOf) };
  },
});

const DAYS = { from: v.string(), to: v.string() };

/** The receipts of those days in Aruba, both included, from the oldest. */
function issuedIn(ctx: CompanyQueryCtx, { from, to }: Span) {
  if (!isIsoDate(from) || !isIsoDate(to) || from > to) fail("invalidInput");
  return ctx.db.query("receipts").withIndex("by_company_issued", (q) =>
    q
      .eq("companyId", ctx.company._id)
      .gte("issuedAt", startInAruba(from))
      .lt("issuedAt", startInAruba(addDays(to, 1))),
  );
}

/**
 * What was sold in a month at most, for the dashboard. The app asks for the months of a year
 * one by one: those that are over never change, so their answers come from the cache.
 */
export const sales = companyQuery({
  args: DAYS,
  handler: async (ctx, days) => {
    const receipts = issuedIn(ctx, days);
    if (spanDays(days) > MAX_SPAN_DAYS) fail("invalidInput");
    return summarizeSales(await receipts.collect());
  },
});

/** Everything in the receipts of those days that belongs in a spreadsheet. */
export const history = companyQuery({
  args: { ...DAYS, paginationOpts: paginationOptsValidator },
  handler: async (ctx, { paginationOpts, ...days }) => {
    const result = await issuedIn(ctx, days).paginate(paginationOpts);
    return {
      ...result,
      page: result.page.map((receipt) => ({
        number: receipt.number,
        issuedAt: receipt.issuedAt,
        currency: receipt.currency,
        method: receipt.method,
        customer: receipt.customer,
        lines: receipt.lines,
        totalCents: receipt.totalCents,
        voidedAt: receipt.voidedAt,
      })),
    };
  },
});

/** The receipts of those days as they are printed, for their PDFs. */
export const documents = companyQuery({
  args: { ...DAYS, paginationOpts: paginationOptsValidator },
  handler: async (ctx, { paginationOpts, ...days }) => {
    const result = await issuedIn(ctx, days).paginate(paginationOpts);
    return {
      ...result,
      page: result.page.map((receipt) => ({
        document: documentOf(receipt),
        shareToken: receipt.shareToken ?? null,
      })),
    };
  },
});

export const get = companyQuery({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    // The id comes from the address bar, so a mistyped one means "not found", not a crash.
    const id = ctx.db.normalizeId("receipts", args.id);
    const receipt = id && (await ctx.db.get("receipts", id));
    if (!receipt || receipt.companyId !== ctx.company._id) return null;
    return {
      _id: receipt._id,
      document: documentOf(receipt),
      clientId: receipt.clientId ?? null,
      shareToken: receipt.shareToken ?? null,
    };
  },
});

/** What a customer sees behind the QR code. The token is 192 random bits and can be revoked. */
export const shared = publicQuery({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    if (token.length < 32) return null;
    const receipt = await ctx.db
      .query("receipts")
      .withIndex("by_share_token", (q) => q.eq("shareToken", token))
      .unique();
    // While an account is being erased, its receipts are already out of reach.
    const company = receipt && (await ctx.db.get("companies", receipt.companyId));
    return receipt && company ? documentOf(receipt) : null;
  },
});

/**
 * Numbers a sale and freezes it, all at once. Calling it again with the same key
 * returns the same receipt, so a retry never uses a second number. A customer who is not a
 * client yet becomes one.
 */
export const create = companyMutation({
  args: {
    key: v.string(),
    token: v.string(),
    lines: v.array(vReceiptLine),
    currency: vCurrency,
    method: vPaymentMethod,
    customer: v.optional(v.string()),
    /** The client that was chosen. Without it, the customer is found by name. */
    clientId: v.optional(v.id("clients")),
  },
  returns: v.id("receipts"),
  handler: async (ctx, args) => {
    const { company } = ctx;
    const key = input.clientKey(args.key);
    const existing = await ctx.db
      .query("receipts")
      .withIndex("by_company_key", (q) => q.eq("companyId", company._id).eq("key", key))
      .unique();
    if (existing) return existing._id;
    await limit(ctx, "issue", company._id);

    const lines = input.receiptLines(args.lines);
    const customer = input.printedOptional(args.customer, "customer", LIMITS.name);
    const totalCents = receiptTotal(lines);
    const problem = totalProblem(totalCents);
    if (problem === "tooLarge") fail("totalTooLarge");
    if (problem) fail("invalidInput", "unitPrice");

    const chosen = args.clientId && (await getOwned(ctx, "clients", args.clientId))._id;
    const clientId = customer && (chosen ?? (await clientOrNew(ctx, customer)));
    const sequence = company.nextReceipt ?? 1;
    await ctx.db.patch("companies", company._id, { nextReceipt: sequence + 1 });
    return await ctx.db.insert("receipts", {
      companyId: company._id,
      key,
      number: formatNumber(RECEIPT_PREFIX, sequence),
      issuedAt: Date.now(),
      currency: args.currency,
      language: company.invoicing.language,
      method: args.method,
      customer,
      clientId: clientId || undefined,
      lines,
      totalCents,
      issuer: company.issuer,
      footer: company.invoicing.footer,
      shareToken: input.shareToken(args.token),
    });
  },
});

/** A receipt is never deleted, so the numbers have no gaps. It says that it does not count. */
export const cancel = companyMutation({
  args: { id: v.id("receipts") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const receipt = await getOwned(ctx, "receipts", id);
    if (receipt.voidedAt === undefined) {
      await ctx.db.patch("receipts", id, { voidedAt: Date.now() });
    }
    return null;
  },
});

/** The page behind the QR code stops working for good. */
export const unshare = companyMutation({
  args: { id: v.id("receipts") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    await getOwned(ctx, "receipts", id);
    await ctx.db.patch("receipts", id, { shareToken: undefined });
    return null;
  },
});
