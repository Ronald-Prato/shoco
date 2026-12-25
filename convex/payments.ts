import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import { monthOf, todayInAruba } from "../shared/dates";
import { vPaymentMethod } from "../shared/invoice/model";
import { balanceOf } from "../shared/invoice/totals";
import { LIMITS } from "../shared/limits";
import { MAX_CENTS } from "../shared/money";
import { saleMonthsOn } from "../shared/tax";
import { fail } from "./lib/errors";
import { companyMutation, companyQuery, getOwned } from "./lib/functions";
import * as input from "./lib/input";
import { addEntry, removeEntry } from "./lib/ledger";

/** A payment lowers what the customer owes. A refund returns what was paid in excess. */
export const record = companyMutation({
  args: {
    invoiceId: v.id("invoices"),
    requestId: v.string(),
    kind: v.union(v.literal("payment"), v.literal("refund")),
    amountCents: v.number(),
    date: v.string(),
    method: vPaymentMethod,
    reference: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const companyId = ctx.company._id;
    const requestId = input.clientKey(args.requestId);
    const repeated = await ctx.db
      .query("payments")
      .withIndex("by_request", (q) => q.eq("companyId", companyId).eq("requestId", requestId))
      .unique();
    if (repeated) return null;

    const invoice = await getOwned(ctx, "invoices", args.invoiceId);
    if (invoice.kind !== "invoice" || !invoice.number) fail("notIssued");
    const amount = input.integer(args.amountCents, "amount", 1, MAX_CENTS);
    if (input.date(args.date, "date") > todayInAruba(Date.now())) fail("invalidInput", "date");

    const balance = balanceOf({
      totalCents: invoice.totals.totalCents,
      paidCents: invoice.paidCents,
      creditedCents: invoice.creditedCents,
    });
    if (amount > (args.kind === "refund" ? -balance : balance)) fail("paymentTooLarge");

    await addEntry(ctx, invoice, {
      requestId,
      kind: args.kind,
      date: args.date,
      amountCents: args.kind === "refund" ? -amount : amount,
      method: args.method,
      reference: input.optional(args.reference, "reference", LIMITS.reference),
    });
    await ctx.db.insert("events", {
      companyId,
      invoiceId: invoice._id,
      userId: ctx.userId,
      type: args.kind,
      amountCents: amount,
    });
    return null;
  },
});

/** Undoes a payment typed by mistake. The timeline keeps a record of it. */
export const remove = companyMutation({
  args: { id: v.id("payments") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const payment = await getOwned(ctx, "payments", id);
    if (payment.kind === "credit") fail("invalidInput", "kind");
    const invoice = await getOwned(ctx, "invoices", payment.invoiceId);
    // Removing a payment that was already refunded would leave a negative amount paid.
    if (invoice.paidCents - payment.amountCents < 0) fail("refundedPayment");
    await removeEntry(ctx, invoice, payment);
    await ctx.db.insert("events", {
      companyId: ctx.company._id,
      invoiceId: invoice._id,
      userId: ctx.userId,
      type: "paymentRemoved",
      amountCents: Math.abs(payment.amountCents),
    });
    return null;
  },
});

/** The payments and refunds of one invoice, latest first. */
export const listByInvoice = companyQuery({
  args: { invoiceId: v.id("invoices"), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { invoiceId, paginationOpts }) => {
    await getOwned(ctx, "invoices", invoiceId);
    const page = await ctx.db
      .query("payments")
      .withIndex("by_invoice_date", (q) => q.eq("invoiceId", invoiceId))
      .order("desc")
      .filter((q) => q.neq(q.field("kind"), "credit"))
      .paginate(paginationOpts);
    return {
      ...page,
      page: page.page.map(({ _id, date, amountCents, method, reference }) => ({
        _id,
        date,
        amountCents,
        method: method ?? null,
        reference: reference ?? null,
      })),
    };
  },
});

/** What was collected in a month for sales on the cash basis. Same shape as invoices.listByMonth. */
export const listByMonth = companyQuery({
  args: { month: v.string(), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { month, paginationOpts }) => {
    const { _id: companyId, tax, taxHistory } = ctx.company;
    const sales = saleMonthsOn("cash", tax, taxHistory);
    if (sales.length === 0) return { page: [], isDone: true, continueCursor: "" };
    const page = await ctx.db
      .query("payments")
      .withIndex("by_company_date", (q) =>
        q
          .eq("companyId", companyId)
          .gte("date", `${monthOf(month)}-01`)
          .lte("date", `${monthOf(month)}-31`),
      )
      .filter((q) =>
        q.and(
          // Most credit notes change nothing about what was already collected.
          q.or(q.neq(q.field("awgCents"), 0), q.neq(q.field("awgTaxableCents"), 0)),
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
      page: await Promise.all(
        page.page.map(async (payment) => {
          const invoice = await ctx.db.get("invoices", payment.invoiceId);
          return {
            _id: payment._id,
            invoiceId: payment.invoiceId,
            kind: payment.kind,
            date: payment.date,
            number: invoice?.number ?? "",
            clientName: invoice?.client?.name ?? "",
            currency: invoice?.currency ?? "AWG",
            amountCents: payment.amountCents,
            awgCents: payment.awgCents,
            awgTaxableCents: payment.awgTaxableCents,
          };
        }),
      ),
    };
  },
});
