import type { InvoiceDocument } from "@shared/invoice/model";
import type { PreviewLogo } from "./InvoicePreview";

export type PdfSource = {
  document: InvoiceDocument;
  logo: PreviewLogo | null;
  /** The original archived when the document was issued. */
  pdfUrl: string | null;
  issuedAt?: number | null;
};

async function download(url: string): Promise<Response> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Download failed with status ${response.status}`);
  return response;
}

/** The archived original or, in the seconds before it exists, the same file made here. */
export async function loadPdf({ document, logo, pdfUrl, issuedAt }: PdfSource): Promise<Blob> {
  if (pdfUrl) {
    const file = await (await download(pdfUrl)).arrayBuffer();
    return new Blob([file], { type: "application/pdf" });
  }
  // Loaded on demand: the PDF writer and its fonts are the heaviest part of the app.
  const { renderInvoicePdf } = await import("@shared/invoice/pdf");
  const bytes = logo && new Uint8Array(await (await download(logo.url)).arrayBuffer());
  const pdf = await renderInvoicePdf(document, {
    logo: logo && bytes ? { bytes, width: logo.width, height: logo.height } : undefined,
    createdAt: issuedAt ?? Date.now(),
  });
  return new Blob([pdf as Uint8Array<ArrayBuffer>], { type: "application/pdf" });
}
