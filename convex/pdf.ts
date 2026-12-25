/** Archives the original PDF of every issued document, as it was on the day of issue. */
import { v } from "convex/values";
import { renderInvoicePdf } from "../shared/invoice/pdf";
import { internal } from "./_generated/api";
import { internalAction, internalMutation, internalQuery } from "./_generated/server";
import { documentOf } from "./lib/documents";

const MAX_ATTEMPTS = 4;

export const archive = internalAction({
  args: { invoiceId: v.id("invoices"), attempt: v.number() },
  returns: v.null(),
  handler: async (ctx, { invoiceId, attempt }) => {
    const source = await ctx.runQuery(internal.pdf.source, { invoiceId });
    if (!source) return null;
    try {
      const file = source.logo && (await ctx.storage.get(source.logo.storageId));
      const logo =
        file && source.logo
          ? { ...source.logo, bytes: new Uint8Array(await file.arrayBuffer()) }
          : undefined;
      const bytes = await renderInvoicePdf(source.document, { logo, createdAt: source.issuedAt });
      const pdfId = await ctx.storage.store(
        new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "application/pdf" }),
      );
      await ctx.runMutation(internal.pdf.attach, { invoiceId, pdfId });
    } catch (error) {
      console.error(`Could not archive the PDF of ${invoiceId} (attempt ${attempt})`, error);
      if (attempt < MAX_ATTEMPTS) {
        await ctx.scheduler.runAfter(1000 * 4 ** attempt, internal.pdf.archive, {
          invoiceId,
          attempt: attempt + 1,
        });
      }
    }
    return null;
  },
});

export const source = internalQuery({
  args: { invoiceId: v.id("invoices") },
  handler: async (ctx, { invoiceId }) => {
    const invoice = await ctx.db.get("invoices", invoiceId);
    const company = invoice && (await ctx.db.get("companies", invoice.companyId));
    if (!invoice?.issuedAt || !company || invoice.pdfId) return null;
    return {
      document: await documentOf(ctx, invoice, company),
      logo: invoice.logo ?? null,
      issuedAt: invoice.issuedAt,
    };
  },
});

export const attach = internalMutation({
  args: { invoiceId: v.id("invoices"), pdfId: v.id("_storage") },
  returns: v.null(),
  handler: async (ctx, { invoiceId, pdfId }) => {
    const invoice = await ctx.db.get("invoices", invoiceId);
    // A retry may finish second, and the account may be gone: keep only the first file.
    if (!invoice || invoice.pdfId) await ctx.storage.delete(pdfId);
    else await ctx.db.patch("invoices", invoiceId, { pdfId });
    return null;
  },
});

/** Run by cron: picks up documents whose archive failed every attempt. */
export const retryMissing = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const anHourAgo = Date.now() - 60 * 60 * 1000;
    const missing = await ctx.db
      .query("invoices")
      .withIndex("by_pdf", (q) =>
        q.eq("pdfId", undefined).gt("issuedAt", 0).lt("issuedAt", anHourAgo),
      )
      .take(50);
    for (const { _id } of missing) {
      await ctx.scheduler.runAfter(0, internal.pdf.archive, { invoiceId: _id, attempt: 1 });
    }
    return null;
  },
});
