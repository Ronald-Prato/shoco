import { PDFDocument } from "pdf-lib";
import { describe, drawLayout } from "../invoice/pdf";
import { layoutReceipt } from "./layout";
import type { ReceiptDocument } from "./model";

/** A page of 80 mm, ready for a receipt printer. The same receipt always gives the same file. */
export async function renderReceiptPdf(receipt: ReceiptDocument): Promise<Uint8Array> {
  const layout = layoutReceipt(receipt);
  const pdf = await PDFDocument.create();
  describe(pdf, {
    title: layout.title,
    author: receipt.issuer.legalName,
    subject: layout.title,
    language: receipt.language,
    createdAt: receipt.issuedAt,
  });
  await drawLayout(pdf, layout);
  return await pdf.save();
}
