import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import { components, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { internalMutation, type MutationCtx } from "./_generated/server";
import { finishNote, leaveWallet } from "./lib/credits";
import { companyOf, companyQuery, userMutation } from "./lib/functions";
import { forgetOwed } from "./lib/ledger";

const PURGE_BATCH = 50;

/** One page of everything a company stored, for the "download my records" archive. */
export const exportPage = companyQuery({
  args: {
    table: v.union(
      v.literal("clients"),
      v.literal("items"),
      v.literal("invoices"),
      v.literal("payments"),
      v.literal("receipts"),
    ),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, { table, paginationOpts }) => {
    const companyId = ctx.company._id;
    const result =
      table === "payments"
        ? await ctx.db
            .query("payments")
            .withIndex("by_company_date", (q) => q.eq("companyId", companyId))
            .paginate(paginationOpts)
        : await ctx.db
            .query(table)
            .withIndex("by_company", (q) => q.eq("companyId", companyId))
            .paginate(paginationOpts);
    return {
      ...result,
      page: await Promise.all(
        result.page.map(async (row) => ({
          row: { ...row, shareToken: undefined },
          /** The document a payment belongs to, or the number of the document itself. */
          number:
            "invoiceId" in row
              ? ((await ctx.db.get("invoices", row.invoiceId))?.number ?? null)
              : "number" in row
                ? (row.number ?? null)
                : null,
          pdfUrl: "pdfId" in row && row.pdfId ? await ctx.storage.getUrl(row.pdfId) : null,
        })),
      ),
    };
  },
});

/**
 * Changes with every document issued and every payment. Pages read before and after the
 * same mark agree with each other.
 */
export const exportMark = companyQuery({
  args: {},
  returns: v.union(v.string(), v.null()),
  handler: async (ctx) => {
    const latest = await ctx.db
      .query("events")
      .withIndex("by_company", (q) => q.eq("companyId", ctx.company._id))
      .order("desc")
      .first();
    return latest?._id ?? null;
  },
});

/** Signs the user out everywhere and erases the account. The records go in batches. */
export const remove = userMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { userId } = ctx;
    const company = await companyOf(ctx, userId);
    if (company) {
      await ctx.db.delete("companies", company._id);
      await ctx.scheduler.runAfter(0, internal.account.purgeCompany, {
        companyId: company._id,
        logoId: company.logo?.storageId,
      });
    }
    const consents = await ctx.db
      .query("consents")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .take(100);
    for (const { _id } of consents) await ctx.db.delete("consents", _id);
    await ctx.runMutation(components.authGoogle.provider.deleteUser, { userId });
    const sessions = await ctx.runQuery(components.auth.public.listSessions, { userId });
    await ctx.runMutation(components.auth.public.revokeSessions, {
      sessionIds: sessions.map(({ sessionId }) => sessionId),
    });
    await leaveWallet(ctx, userId);
    await ctx.db.delete("users", userId);
    return null;
  },
});

async function deleteFile(ctx: MutationCtx, id: Id<"_storage"> | undefined) {
  if (id && (await ctx.db.system.get("_storage", id))) await ctx.storage.delete(id);
}

export const purgeCompany = internalMutation({
  args: { companyId: v.id("companies"), logoId: v.optional(v.id("_storage")) },
  returns: v.null(),
  handler: async (ctx, { companyId, logoId }) => {
    await deleteFile(ctx, logoId);
    let deleted = 0;
    const invoices = await ctx.db
      .query("invoices")
      .withIndex("by_company", (q) => q.eq("companyId", companyId))
      .take(PURGE_BATCH);
    for (const invoice of invoices) {
      await deleteFile(ctx, invoice.pdfId);
      await deleteFile(ctx, invoice.logo?.storageId);
      await ctx.db.delete("invoices", invoice._id);
      deleted++;
    }
    const notes = await ctx.db
      .query("voiceNotes")
      .withIndex("by_company", (q) => q.eq("companyId", companyId))
      .take(PURGE_BATCH);
    for (const { _id } of notes) {
      // What they cost stays in the total of the day, which says nothing about who.
      await finishNote(ctx, _id);
      await ctx.db.delete("voiceNotes", _id);
    }
    deleted += notes.length;
    for (const table of ["clients", "items", "events", "receipts", "creditRequests"] as const) {
      const rows = await ctx.db
        .query(table)
        .withIndex("by_company", (q) => q.eq("companyId", companyId))
        .take(PURGE_BATCH);
      for (const { _id } of rows) await ctx.db.delete(_id);
      deleted += rows.length;
    }
    const payments = await ctx.db
      .query("payments")
      .withIndex("by_company_date", (q) => q.eq("companyId", companyId))
      .take(PURGE_BATCH);
    const months = await ctx.db
      .query("months")
      .withIndex("by_company_month", (q) => q.eq("companyId", companyId))
      .take(PURGE_BATCH);
    for (const { _id } of [...payments, ...months]) await ctx.db.delete(_id);
    deleted += payments.length + months.length;
    if (deleted === 0) await forgetOwed(ctx, companyId);
    else await ctx.scheduler.runAfter(0, internal.account.purgeCompany, { companyId });
    return null;
  },
});
