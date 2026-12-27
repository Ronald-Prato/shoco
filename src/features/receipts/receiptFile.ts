import type { ReceiptDocument } from "@shared/receipt/model";
import { siteUrl } from "@/lib/device";
import { saveFile } from "@/lib/browser";

/** The page of the customer. Its address is also the QR code. */
export const receiptUrl = (token: string) => `${siteUrl()}/r/${token}`;

export async function downloadReceipt(document: ReceiptDocument): Promise<void> {
  // Loaded on demand: the PDF writer and its fonts are the heaviest part of the app.
  const { renderReceiptPdf } = await import("@shared/receipt/pdf");
  const pdf = await renderReceiptPdf(document);
  const file = new Blob([pdf as Uint8Array<ArrayBuffer>], { type: "application/pdf" });
  await saveFile(file, `${document.number}.pdf`);
}
