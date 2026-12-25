import { v } from "convex/values";
import { addMonths, filingDeadline, isIsoDate, isIsoMonth, monthOf } from "../shared/dates";
import { ratesForMonth, taxOnTurnover, taxSettingsFor } from "../shared/tax";
import { fail } from "./lib/errors";
import { companyQuery, type CompanyQueryCtx } from "./lib/functions";
import { owedTotals } from "./lib/ledger";

/** One row per month and sale month, so at most a few for each month that is still being paid. */
async function monthTotals(ctx: CompanyQueryCtx, from: string, to: string) {
  const rows = await ctx.db
    .query("months")
    .withIndex("by_company_month", (q) =>
      q.eq("companyId", ctx.company._id).gte("month", from).lte("month", to),
    )
    .collect();
  const { tax, taxHistory } = ctx.company;
  return (month: string) => {
    const { basis, regime } = taxSettingsFor(month, tax, taxHistory);
    let [collectedCents, turnoverCents, taxableCents, otherBasis] = [0, 0, 0, false];
    for (const row of rows.filter((candidate) => candidate.month === month)) {
      const saleBasis = taxSettingsFor(row.saleMonth, tax, taxHistory).basis;
      const cash = saleBasis === "cash";
      const turnover = cash ? row.collectedCents : row.invoicedCents;
      const taxable = cash ? row.collectedTaxableCents : row.invoicedTaxableCents;
      collectedCents += row.collectedCents;
      turnoverCents += turnover;
      taxableCents += taxable;
      if (saleBasis !== basis && (turnover !== 0 || taxable !== 0)) otherBasis = true;
    }
    return {
      month,
      basis,
      /** Some of it comes from sales invoiced before the basis changed. */
      otherBasis,
      regime,
      collectedCents,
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
