/**
 * Keeps the running totals that the dashboard and the tax report read, in the
 * same transaction as the write they describe. Reports never scan invoices.
 */
import { DirectAggregate } from "@convex-dev/aggregate";
import { monthOf } from "../../shared/dates";
import { balanceOf, statusOf, taxableCollected } from "../../shared/invoice/totals";
import { toAwg } from "../../shared/money";
import { components } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

type MonthAmounts = Pick<
  Doc<"months">,
  "invoicedCents" | "invoicedTaxableCents" | "collectedCents" | "collectedTaxableCents"
>;

export async function addToMonth(
  ctx: MutationCtx,
  companyId: Id<"companies">,
  date: string,
  change: Partial<MonthAmounts>,
): Promise<void> {
  const month = monthOf(date);
  const row = await ctx.db
    .query("months")
    .withIndex("by_company_month", (q) => q.eq("companyId", companyId).eq("month", month))
    .unique();
  const amounts: MonthAmounts = {
    invoicedCents: (row?.invoicedCents ?? 0) + (change.invoicedCents ?? 0),
    invoicedTaxableCents: (row?.invoicedTaxableCents ?? 0) + (change.invoicedTaxableCents ?? 0),
    collectedCents: (row?.collectedCents ?? 0) + (change.collectedCents ?? 0),
    collectedTaxableCents: (row?.collectedTaxableCents ?? 0) + (change.collectedTaxableCents ?? 0),
  };
  if (row) await ctx.db.patch("months", row._id, amounts);
  else await ctx.db.insert("months", { companyId, month, ...amounts });
}

/**
 * What customers owe, in florins: one entry per unpaid invoice, sorted by due date
 * within each company. Sums and counts stay exact however many invoices there are.
 */
const owedByDueDate = new DirectAggregate<{
  Namespace: Id<"companies">;
  Key: string;
  Id: Id<"invoices">;
}>(components.aggregate);

function owed(invoice: Doc<"invoices">): number {
  const { totalCents } = invoice.totals;
  const { paidCents, creditedCents } = invoice;
  return Math.max(0, toAwg(balanceOf({ totalCents, paidCents, creditedCents }), invoice.awgRate));
}

/** Call it after every change to what is left to pay of an invoice. */
export async function trackOwed(ctx: MutationCtx, invoice: Doc<"invoices">): Promise<void> {
  const item = { namespace: invoice.companyId, key: invoice.dueDate ?? "", id: invoice._id };
  const sumValue = owed(invoice);
  if (sumValue > 0) await owedByDueDate.replaceOrInsert(ctx, item, { ...item, sumValue });
  else await owedByDueDate.deleteIfExists(ctx, item);
}

export async function owedTotals(ctx: QueryCtx, namespace: Id<"companies">, today: string) {
  const overdue = {
    namespace,
    bounds: {
      // Invoices without a due date have an empty key and are never overdue.
      lower: { key: "", inclusive: false },
      upper: { key: today, inclusive: false },
    },
  };
  const queries = [{ namespace }, overdue];
  const [sums, counts] = await Promise.all([
    owedByDueDate.sumBatch(ctx, queries),
    owedByDueDate.countBatch(ctx, queries),
  ]);
  return {
    outstandingCents: sums[0] ?? 0,
    openCount: counts[0] ?? 0,
    overdueCents: sums[1] ?? 0,
    overdueCount: counts[1] ?? 0,
  };
}

export async function forgetOwed(ctx: MutationCtx, namespace: Id<"companies">): Promise<void> {
  await owedByDueDate.clear(ctx, { namespace });
}

function collected(invoice: Doc<"invoices">) {
  const { paidCents, creditedCents, creditedTaxableCents, awgRate } = invoice;
  const { totalCents, taxableCents } = invoice.totals;
  const taxable = taxableCollected({
    totalCents,
    taxableCents,
    paidCents,
    creditedCents,
    creditedTaxableCents,
  });
  return { awgCents: toAwg(paidCents, awgRate), awgTaxableCents: toAwg(taxable, awgRate) };
}

type SettlementChange = Partial<
  Pick<Doc<"invoices">, "paidCents" | "creditedCents" | "creditedTaxableCents">
>;

/**
 * Changes what was paid or credited of an invoice, and returns how much the
 * collected florins move. The amounts come from running totals, so all the
 * entries of an invoice add up to exactly what it collected.
 */
export async function settle(
  ctx: MutationCtx,
  invoice: Doc<"invoices">,
  change: SettlementChange,
): Promise<{ awgCents: number; awgTaxableCents: number }> {
  const next = { ...invoice, ...change };
  const status = statusOf({
    totalCents: next.totals.totalCents,
    paidCents: next.paidCents,
    creditedCents: next.creditedCents,
  });
  await ctx.db.patch("invoices", invoice._id, { ...change, status });
  await trackOwed(ctx, next);
  const [before, after] = [collected(invoice), collected(next)];
  return {
    awgCents: after.awgCents - before.awgCents,
    awgTaxableCents: after.awgTaxableCents - before.awgTaxableCents,
  };
}
