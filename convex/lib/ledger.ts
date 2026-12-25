/**
 * Keeps the running totals that the dashboard and the tax report read, in the
 * same transaction as the write they describe. Reports never scan invoices.
 */
import { monthOf } from "../../shared/dates";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { balanceOf } from "../../shared/invoice/totals";
import { toAwg } from "../../shared/money";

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

type Settled = Pick<Doc<"invoices">, "totals" | "paidCents" | "creditedCents" | "awgRate">;

/** What an invoice adds to the amount owed to the company, in florins. */
function owed(invoice: Settled | null): number {
  if (!invoice) return 0;
  const balance = balanceOf({
    totalCents: invoice.totals.totalCents,
    paidCents: invoice.paidCents,
    creditedCents: invoice.creditedCents,
  });
  return Math.max(0, toAwg(balance, invoice.awgRate));
}

export async function moveBalance(
  ctx: MutationCtx,
  companyId: Id<"companies">,
  before: Settled | null,
  after: Settled,
): Promise<void> {
  const from = owed(before);
  const to = owed(after);
  const cents = to - from;
  const count = Number(to > 0) - Number(from > 0);
  if (cents === 0 && count === 0) return;
  const row = await ctx.db
    .query("balances")
    .withIndex("by_company", (q) => q.eq("companyId", companyId))
    .unique();
  if (row) {
    await ctx.db.patch("balances", row._id, {
      outstandingCents: row.outstandingCents + cents,
      openCount: row.openCount + count,
    });
  } else {
    await ctx.db.insert("balances", { companyId, outstandingCents: cents, openCount: count });
  }
}
