/**
 * Keeps the running totals that the dashboard and the tax report read, in the
 * same transaction as the write they describe. Reports never scan invoices.
 */
import { DirectAggregate } from "@convex-dev/aggregate";
import { monthOf } from "../../shared/dates";
import {
  balanceOf,
  type Collected,
  hasEarlyRefund,
  settleEntries,
  statusOf,
} from "../../shared/invoice/totals";
import { toAwg } from "../../shared/money";
import { components } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { fail } from "./errors";

type MonthAmounts = Pick<
  Doc<"months">,
  "invoicedCents" | "invoicedTaxableCents" | "collectedCents" | "collectedTaxableCents"
>;

export async function addToMonth(
  ctx: MutationCtx,
  companyId: Id<"companies">,
  { month, saleMonth }: { month: string; saleMonth: string },
  change: Partial<MonthAmounts>,
): Promise<void> {
  const row = await ctx.db
    .query("months")
    .withIndex("by_company_month", (q) =>
      q.eq("companyId", companyId).eq("month", month).eq("saleMonth", saleMonth),
    )
    .unique();
  const amounts: MonthAmounts = {
    invoicedCents: (row?.invoicedCents ?? 0) + (change.invoicedCents ?? 0),
    invoicedTaxableCents: (row?.invoicedTaxableCents ?? 0) + (change.invoicedTaxableCents ?? 0),
    collectedCents: (row?.collectedCents ?? 0) + (change.collectedCents ?? 0),
    collectedTaxableCents: (row?.collectedTaxableCents ?? 0) + (change.collectedTaxableCents ?? 0),
  };
  if (row) await ctx.db.patch("months", row._id, amounts);
  else await ctx.db.insert("months", { companyId, month, saleMonth, ...amounts });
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

/** All the entries of an invoice are worked out together, in one transaction. */
const MAX_ENTRIES = 500;

type NewEntry = Pick<
  Doc<"payments">,
  "requestId" | "kind" | "date" | "amountCents" | "method" | "reference"
> &
  Partial<Pick<Doc<"payments">, "creditedCents" | "creditedTaxableCents">>;

/** Every entry of an invoice, oldest first. */
export async function listEntries(
  ctx: QueryCtx,
  invoiceId: Id<"invoices">,
): Promise<Doc<"payments">[]> {
  const entries = await ctx.db
    .query("payments")
    .withIndex("by_invoice_date", (q) => q.eq("invoiceId", invoiceId))
    .take(MAX_ENTRIES + 1);
  if (entries.length > MAX_ENTRIES) fail("tooManyPayments");
  return entries;
}

const saleMonthOf = ({ saleMonth, issueDate }: Doc<"invoices">) => saleMonth ?? monthOf(issueDate);

/** Adds payments, refunds or credit notes to an issued invoice. */
export async function addEntries(
  ctx: MutationCtx,
  invoice: Doc<"invoices">,
  entries: readonly NewEntry[],
): Promise<void> {
  for (const entry of entries) {
    await ctx.db.insert("payments", {
      creditedCents: 0,
      creditedTaxableCents: 0,
      ...entry,
      companyId: invoice.companyId,
      invoiceId: invoice._id,
      saleMonth: saleMonthOf(invoice),
      awgCents: 0,
      awgTaxableCents: 0,
    });
  }
  await settle(ctx, invoice);
}

export async function removeEntries(
  ctx: MutationCtx,
  invoice: Doc<"invoices">,
  entries: readonly Doc<"payments">[],
): Promise<void> {
  for (const { _id } of entries) await ctx.db.delete("payments", _id);
  await settle(ctx, invoice, entries);
}

/**
 * Brings an invoice, its entries and the months up to date after entries came or
 * went. An entry with an old date also changes what the later ones collected.
 */
async function settle(
  ctx: MutationCtx,
  invoice: Doc<"invoices">,
  removed: readonly Doc<"payments">[] = [],
): Promise<void> {
  const entries = await listEntries(ctx, invoice._id);
  if (hasEarlyRefund(entries)) fail(removed.length > 0 ? "refundedPayment" : "refundTooEarly");
  const { totalCents, taxableCents } = invoice.totals;
  const { moves, ...settlement } = settleEntries(
    { totalCents, taxableCents, awgRate: invoice.awgRate },
    entries,
  );

  const months = new Map<string, Collected>();
  const addMove = (date: string, awgCents: number, awgTaxableCents: number) => {
    const sum = months.get(monthOf(date)) ?? { awgCents: 0, awgTaxableCents: 0 };
    months.set(monthOf(date), {
      awgCents: sum.awgCents + awgCents,
      awgTaxableCents: sum.awgTaxableCents + awgTaxableCents,
    });
  };
  for (const entry of removed) addMove(entry.date, -entry.awgCents, -entry.awgTaxableCents);
  for (const [index, entry] of entries.entries()) {
    const move = moves[index]!;
    const awgCents = move.awgCents - entry.awgCents;
    const awgTaxableCents = move.awgTaxableCents - entry.awgTaxableCents;
    if (awgCents === 0 && awgTaxableCents === 0) continue;
    await ctx.db.patch("payments", entry._id, move);
    addMove(entry.date, awgCents, awgTaxableCents);
  }
  const saleMonth = saleMonthOf(invoice);
  for (const [month, { awgCents, awgTaxableCents }] of months) {
    if (awgCents === 0 && awgTaxableCents === 0) continue;
    await addToMonth(
      ctx,
      invoice.companyId,
      { month, saleMonth },
      { collectedCents: awgCents, collectedTaxableCents: awgTaxableCents },
    );
  }

  const status = statusOf({ totalCents, ...settlement });
  await ctx.db.patch("invoices", invoice._id, { ...settlement, status });
  await trackOwed(ctx, { ...invoice, ...settlement });
}
