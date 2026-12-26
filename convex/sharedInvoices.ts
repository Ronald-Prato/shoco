import { v } from "convex/values";
import { balanceOf } from "../shared/invoice/totals";
import type { Doc } from "./_generated/dataModel";
import { env, internalQuery, type QueryCtx } from "./_generated/server";
import { documentOf, logoView } from "./lib/documents";
import { publicQuery } from "./lib/functions";

/** Served by http.ts. */
export const SHARED_PDF_PATH = "/shared-invoice.pdf";

/** The token is 192 random bits and can be revoked. */
async function findShared(ctx: QueryCtx, token: string): Promise<Doc<"invoices"> | null> {
  if (token.length < 32) return null;
  return await ctx.db
    .query("invoices")
    .withIndex("by_share_token", (q) => q.eq("shareToken", token))
    .unique();
}

/**
 * What a customer sees behind a public link. How and when it was paid and the
 * timeline stay private.
 */
export const get = publicQuery({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const invoice = await findShared(ctx, token);
    const company = invoice && (await ctx.db.get("companies", invoice.companyId));
    if (!invoice?.number || !company) return null;
    const { totalCents } = invoice.totals;
    const { paidCents, creditedCents } = invoice;
    return {
      document: await documentOf(ctx, invoice, company),
      logo: await logoView(ctx, invoice.logo),
      pdfUrl: invoice.pdfId
        ? `${env.CONVEX_SITE_URL}${SHARED_PDF_PATH}?token=${encodeURIComponent(token)}`
        : null,
      status: invoice.status,
      /** Only its number. Its own link is what opens it. */
      replacedBy: invoice.replacedBy?.number ?? null,
      paidCents,
      creditedCents,
      balanceCents:
        invoice.kind === "invoice" ? balanceOf({ totalCents, paidCents, creditedCents }) : 0,
    };
  },
});

export const pdf = internalQuery({
  args: { token: v.string() },
  returns: v.union(v.id("_storage"), v.null()),
  handler: async (ctx, { token }) => (await findShared(ctx, token))?.pdfId ?? null,
});
