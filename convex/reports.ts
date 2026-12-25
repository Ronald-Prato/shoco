import { v } from "convex/values";
import { addMonths, filingDeadline, isIsoDate, isIsoMonth, monthOf } from "../shared/dates";
import { balanceOf } from "../shared/invoice/totals";
import { toAwg } from "../shared/money";
import { ratesForMonth, taxOnTurnover } from "../shared/tax";
import { fail } from "./lib/errors";
import { companyQuery, type CompanyQueryCtx } from "./lib/functions";

const OVERDUE_LIMIT = 200;

async function monthTotals(ctx: CompanyQueryCtx, from: string, to: string) {
  const rows = await ctx.db
    .query("months")
    .withIndex("by_company_month", (q) =>
      q.eq("companyId", ctx.company._id).gte("month", from).lte("month", to),
    )
    .take(24);
  const { basis, regime } = ctx.company.tax;
  return (month: string) => {
    const row = rows.find((candidate) => candidate.month === month);
    const turnoverCents = (basis === "cash" ? row?.collectedCents : row?.invoicedCents) ?? 0;
    const taxableCents =
      (basis === "cash" ? row?.collectedTaxableCents : row?.invoicedTaxableCents) ?? 0;
    return {
      month,
      invoicedCents: row?.invoicedCents ?? 0,
      collectedCents: row?.collectedCents ?? 0,
      turnoverCents,
      taxableCents,
      exemptCents: turnoverCents - taxableCents,
      // A month of refunds has nothing to pay; the credit is settled with DIMP.
      tax: taxOnTurnover(Math.max(0, taxableCents), month, regime),
      rates: ratesForMonth(month),
      deadline: filingDeadline(month),
    };
  };
}

/** Everything on the dashboard, in florins. `today` comes from the client to keep the query cacheable. */
export const overview = companyQuery({
  args: { today: v.string() },
  handler: async (ctx, { today }) => {
    if (!isIsoDate(today)) fail("invalidInput", "today");
    const companyId = ctx.company._id;
    const current = monthOf(today);
    const totals = await monthTotals(ctx, addMonths(current, -5), current);
    const balances = await ctx.db
      .query("balances")
      .withIndex("by_company", (q) => q.eq("companyId", companyId))
      .unique();
    const overdue = await ctx.db
      .query("invoices")
      .withIndex("by_company_status_due", (q) =>
        q.eq("companyId", companyId).eq("status", "open").gt("dueDate", "").lt("dueDate", today),
      )
      .take(OVERDUE_LIMIT);
    // Until the 15th the return to file is last month's.
    const previous = totals(addMonths(current, -1));
    return {
      outstandingCents: balances?.outstandingCents ?? 0,
      openCount: balances?.openCount ?? 0,
      overdueCount: overdue.length,
      overdueCents: overdue.reduce(
        (sum, { totals: { totalCents }, paidCents, creditedCents, awgRate }) =>
          sum + toAwg(balanceOf({ totalCents, paidCents, creditedCents }), awgRate),
        0,
      ),
      months: Array.from({ length: 6 }, (_, index) => totals(addMonths(current, index - 5))),
      nextReturn: previous.deadline >= today ? previous : totals(current),
      regime: ctx.company.tax.regime,
    };
  },
});

export const month = companyQuery({
  args: { month: v.string() },
  handler: async (ctx, args) => {
    if (!isIsoMonth(args.month)) fail("invalidInput", "month");
    const totals = await monthTotals(ctx, args.month, args.month);
    return { ...totals(args.month), ...ctx.company.tax };
  },
});
