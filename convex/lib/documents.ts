/** Turns rows into the document the preview, the public page and the PDF draw. */
import type { ClientSnapshot, InvoiceDocument } from "../../shared/invoice/model";
import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";

/** What a document is found by. Drafts have no number yet. */
export function searchTextOf(
  clientName: string | undefined,
  { number, reference }: { number?: string; reference?: string },
): string {
  return [number, clientName, reference].filter(Boolean).join(" ");
}

/** Issued documents use their frozen copy. Drafts follow the current company and client. */
export async function documentOf(
  ctx: QueryCtx,
  invoice: Doc<"invoices">,
  company: Doc<"companies">,
): Promise<InvoiceDocument> {
  const issued = invoice.status !== "draft";
  return {
    kind: invoice.kind,
    number: invoice.number,
    issueDate: invoice.issueDate,
    supplyDate: invoice.supplyDate,
    dueDate: invoice.dueDate,
    prepaidDate: invoice.prepaidDate,
    currency: invoice.currency,
    awgRate: invoice.awgRate,
    language: invoice.language,
    issuer: invoice.issuer ?? company.issuer,
    client: invoice.client ?? (await clientSnapshot(ctx, invoice.clientId)),
    lines: invoice.lines,
    discountBps: invoice.discountBps,
    totals: invoice.totals,
    awgCents: invoice.awgCents === undefined ? undefined : Math.abs(invoice.awgCents),
    reference: invoice.reference,
    notes: invoice.notes,
    paymentInstructions: invoice.paymentInstructions,
    footer: issued ? invoice.footer : company.invoicing.footer,
    creditOfNumber: invoice.creditOf?.number,
    creditReason: invoice.creditReason,
    branding: invoice.branding ?? company.branding,
  };
}

async function clientSnapshot(
  ctx: QueryCtx,
  clientId: Id<"clients"> | undefined,
): Promise<ClientSnapshot> {
  const client = clientId && (await ctx.db.get("clients", clientId));
  if (!client) return { name: "", address: "" };
  const { name, address, email, phone, taxId } = client;
  return { name, address, email, phone, taxId };
}

export type LogoView = { url: string; width: number; height: number };

export async function logoView(
  ctx: QueryCtx,
  logo: Doc<"companies">["logo"],
): Promise<LogoView | null> {
  const url = logo ? await ctx.storage.getUrl(logo.storageId) : null;
  return logo && url ? { url, width: logo.width, height: logo.height } : null;
}
