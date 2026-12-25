import { v } from "convex/values";
import { balanceOf } from "../shared/invoice/totals";
import { documentOf, logoView } from "./lib/documents";
import { publicQuery } from "./lib/functions";

/**
 * What a customer sees behind a public link. The token is 192 random bits and
 * can be revoked. Payments, notes to self and the timeline stay private.
 */
export const get = publicQuery({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    if (token.length < 32) return null;
    const invoice = await ctx.db
      .query("invoices")
      .withIndex("by_share_token", (q) => q.eq("shareToken", token))
      .unique();
    const company = invoice && (await ctx.db.get("companies", invoice.companyId));
    if (!invoice?.number || !company) return null;
    const { totalCents } = invoice.totals;
    const { paidCents, creditedCents } = invoice;
    return {
      document: await documentOf(ctx, invoice, company),
      logo: await logoView(ctx, invoice.logo),
      pdfUrl: invoice.pdfId ? await ctx.storage.getUrl(invoice.pdfId) : null,
      status: invoice.status,
      balanceCents:
        invoice.kind === "invoice" ? balanceOf({ totalCents, paidCents, creditedCents }) : 0,
    };
  },
});
