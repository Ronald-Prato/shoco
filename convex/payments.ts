import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import { monthOf, todayInAruba } from "../shared/dates";
import { vPaymentMethod } from "../shared/invoice/model";
import { balanceOf, statusOf, taxableShare } from "../shared/invoice/totals";
import { MAX_CENTS, toAwg } from "../shared/money";
import type { Doc } from "./_generated/dataModel";
import { fail } from "./lib/errors";
import { companyMutation, type CompanyMutationCtx, companyQuery, getOwned } from "./lib/functions";
import * as input from "./lib/input";
import { addToMonth, moveBalance } from "./lib/ledger";

/** Moves the paid amount of an invoice and everything derived from it. */
async function settle(ctx: CompanyMutationCtx, invoice: Doc<"invoices">, paidCents: number) {
  const { totalCents } = invoice.totals;
  const status = statusOf({ totalCents, paidCents, creditedCents: invoice.creditedCents });
  await ctx.db.patch("invoices", invoice._id, { paidCents, status });
  await moveBalance(ctx, ctx.company._id, invoice, { ...invoice, paidCents });
}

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

    const amountCents = args.kind === "refund" ? -amount : amount;
    const awgCents = toAwg(amountCents, invoice.awgRate);
    const awgTaxableCents = toAwg(
      taxableShare(invoice.totals, invoice.paidCents, amountCents),
      invoice.awgRate,
    );
    await ctx.db.insert("payments", {
      companyId,
      invoiceId: invoice._id,
      requestId,
      date: args.date,
      amountCents,
      awgCents,
      awgTaxableCents,
      method: args.method,
      reference: input.optional(args.reference, "reference"),
    });
    await settle(ctx, invoice, invoice.paidCents + amountCents);
    await addToMonth(ctx, companyId, args.date, {
      collectedCents: awgCents,
      collectedTaxableCents: awgTaxableCents,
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
    const invoice = await getOwned(ctx, "invoices", payment.invoiceId);
    const paidCents = invoice.paidCents - payment.amountCents;
    // Removing a payment that was already refunded would leave a negative balance paid.
    if (paidCents < 0) fail("invalidInput", "amount");
    await ctx.db.delete("payments", id);
    await settle(ctx, invoice, paidCents);
    await addToMonth(ctx, ctx.company._id, payment.date, {
      collectedCents: -payment.awgCents,
      collectedTaxableCents: -payment.awgTaxableCents,
    });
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

/** Payments of a month, for the tax report on the cash basis. Same shape as invoices.listByMonth. */
export const listByMonth = companyQuery({
  args: { month: v.string(), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { month, paginationOpts }) => {
    const page = await ctx.db
      .query("payments")
      .withIndex("by_company_date", (q) =>
        q
          .eq("companyId", ctx.company._id)
          .gte("date", `${monthOf(month)}-01`)
          .lte("date", `${monthOf(month)}-31`),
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
