import type { ConvexReactClient } from "convex/react";
import { api } from "@convex/_generated/api";
import { pdfFileName } from "@shared/invoice/fileName";
import type { Span } from "@shared/receipt/sales";
import { loadPdf } from "@/features/invoices/pdfFile";
import { receiptUrl } from "@/features/receipts/receiptFile";
import { pagesOf } from "@/lib/pages";
import { downloadEach } from "@/lib/parallel";
import { pause } from "@/lib/pause";
import { createZip } from "@/lib/zip";

export type PdfFolders = { receipts: string; invoices: string; credits: string };
export type PdfProgress = { done: number; total: number };

/** How long the PDFs may keep the app from answering, in milliseconds. */
const BUSY_LIMIT = 50;

async function all<Row>(pages: AsyncGenerator<Row[]>, signal: AbortSignal): Promise<Row[]> {
  const rows: Row[] = [];
  for await (const page of pages) {
    if (signal.aborted) break;
    rows.push(...page);
  }
  return rows;
}

/**
 * Every receipt, invoice and credit note of those days as a PDF, in one ZIP. Null if there are
 * none, or if it was stopped.
 */
export async function exportPdfs(
  convex: ConvexReactClient,
  span: Span,
  folders: PdfFolders,
  onProgress: (progress: PdfProgress) => void,
  signal: AbortSignal,
): Promise<Blob | null> {
  const receipts = await all(
    pagesOf((paginationOpts) => convex.query(api.receipts.documents, { ...span, paginationOpts })),
    signal,
  );
  const invoices = await all(
    pagesOf((paginationOpts) => convex.query(api.invoices.documents, { ...span, paginationOpts })),
    signal,
  );
  const total = receipts.length + invoices.length;
  if (total === 0 || signal.aborted) return null;

  const zip = createZip();
  const taken = new Set<string>();
  /** Two numbers may look the same as the name of a file, and one would hide the other. */
  const add = (folder: string, name: string, pdf: Uint8Array) => {
    let path = `${folder}/${name}.pdf`;
    for (let copy = 2; taken.has(path.toLowerCase()); copy++) {
      path = `${folder}/${name}-${copy}.pdf`;
    }
    taken.add(path.toLowerCase());
    zip.add(path, pdf);
    onProgress({ done: taken.size, total });
  };
  onProgress({ done: 0, total });

  await downloadEach(invoices, async (invoice) => {
    if (signal.aborted) return;
    const pdf = await loadPdf(invoice);
    const folder = invoice.document.kind === "credit" ? folders.credits : folders.invoices;
    const name = pdfFileName(invoice.document).replace(/\.pdf$/, "");
    add(folder, name, new Uint8Array(await pdf.arrayBuffer()));
  });

  // Loaded on demand: the PDF writer and its fonts are the heaviest part of the app.
  const { renderReceiptPdf } = await import("@shared/receipt/pdf");
  let rested = Date.now();
  for (const { document, shareToken } of receipts) {
    if (signal.aborted) return null;
    const url = shareToken ? receiptUrl(shareToken) : undefined;
    const name = document.number.replace(/[^A-Za-z0-9_-]/g, "_");
    add(folders.receipts, name, await renderReceiptPdf({ ...document, url }));
    if (Date.now() - rested > BUSY_LIMIT) {
      await pause();
      rested = Date.now();
    }
  }
  return signal.aborted ? null : zip.finish();
}
