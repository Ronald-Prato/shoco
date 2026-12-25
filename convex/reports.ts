import { v } from "convex/values";
import { addMonths, filingDeadline, isIsoDate, isIsoMonth, monthOf } from "../shared/dates";
import { ratesForMonth, taxOnTurnover, taxSettingsFor } from "../shared/tax";
import { fail } from "./lib/errors";
import { companyQuery, type CompanyQueryCtx } from "./lib/functions";
import { owedTotals } from "./lib/ledger";

async function monthTotals(ctx: CompanyQueryCtx, from: string, to: string) {
  const rows = await ctx.db
    .query("months")
    .withIndex("by_company_month", (q) =>
      q.eq("companyId", ctx.company._id).gte("month", from).lte("month", to),
    )
    .take(24);
  const { tax, taxHistory } = ctx.company;
  return (month: string) => {
    const { basis, regime } = taxSettingsFor(month, tax, taxHistory);
    const row = rows.find((candidate) => candidate.month === month);
    const turnoverCents = (basis === "cash" ? row?.collectedCents : row?.invoicedCents) ?? 0;
    const taxableCents =
      (basis === "cash" ? row?.collectedTaxableCents : row?.invoicedTaxableCents) ?? 0;
    return {
      month,
      basis,
      regime,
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
    const current = monthOf(today);
    const totals = await monthTotals(ctx, addMonths(current, -5), current);
    // Until the 15th the return to file is last month's.
    const previous = totals(addMonths(current, -1));
    return {
      ...(await owedTotals(ctx, ctx.company._id, today)),
      months: Array.from({ length: 6 }, (_, index) => totals(addMonths(current, index - 5))),
      nextReturn: previous.deadline >= today ? previous : totals(current),
    };
  },
});

export const month = companyQuery({
  args: { month: v.string() },
  handler: async (ctx, args) => {
    if (!isIsoMonth(args.month)) fail("invalidInput", "month");
    const totals = await monthTotals(ctx, args.month, args.month);
    return totals(args.month);
  },
});
