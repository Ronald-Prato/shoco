import type { InvoiceDocument } from "./model";

/** For example "INV-00042_Playa-Kitchen-NV.pdf". Plain letters only, so every system accepts it. */
export function pdfFileName(document: InvoiceDocument): string {
  const slug = (text: string) =>
    text
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replace(/[^A-Za-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60);
  return `${[slug(document.number ?? "draft"), slug(document.client.name)].filter(Boolean).join("_")}.pdf`;
}
