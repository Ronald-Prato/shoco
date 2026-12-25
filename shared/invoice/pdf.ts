/** Draws a layout as a PDF. Runs in the browser and in Convex actions. */
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, type PDFFont, type PDFImage, rgb } from "pdf-lib";
import { hexToRgb } from "./color";
import { FONT_DATA } from "./fonts/data";
import { layoutInvoice } from "./layout";
import type { InvoiceDocument } from "./model";
import type { FontWeight } from "./text";

export type Logo = { bytes: Uint8Array; width: number; height: number };

function pdfColor(hex: string) {
  const [r, g, b] = hexToRgb(hex);
  return rgb(r / 255, g / 255, b / 255);
}

async function embedLogo(pdf: PDFDocument, bytes: Uint8Array): Promise<PDFImage> {
  return bytes[0] === 0x89 ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
}

export async function renderInvoicePdf(
  document: InvoiceDocument,
  options: { logo?: Logo; createdAt: number },
): Promise<Uint8Array> {
  const layout = layoutInvoice(document, options.logo);
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const family = FONT_DATA[layout.font];
  const fonts: Record<FontWeight, PDFFont> = {
    regular: await pdf.embedFont(family.regular),
    medium: await pdf.embedFont(family.medium),
    bold: await pdf.embedFont(family.bold),
  };
  const logo = options.logo ? await embedLogo(pdf, options.logo.bytes) : undefined;

  const createdAt = new Date(options.createdAt);
  pdf.setTitle(layout.title, { showInWindowTitleBar: true });
  pdf.setAuthor(document.issuer.legalName);
  pdf.setSubject(`${layout.title} · ${document.client.name}`);
  pdf.setLanguage(document.language);
  pdf.setProducer("Shoco");
  pdf.setCreator("Shoco");
  pdf.setCreationDate(createdAt);
  pdf.setModificationDate(createdAt);

  for (const { operations } of layout.pages) {
    const page = pdf.addPage([layout.width, layout.height]);
    const flip = (y: number) => layout.height - y;
    for (const operation of operations) {
      switch (operation.type) {
        case "text":
          page.drawText(operation.text, {
            x: operation.x,
            y: flip(operation.y),
            size: operation.size,
            font: fonts[operation.weight],
            color: pdfColor(operation.color),
          });
          break;
        case "rect":
          page.drawRectangle({
            x: operation.x,
            y: flip(operation.y + operation.height),
            width: operation.width,
            height: operation.height,
            color: pdfColor(operation.color),
          });
          break;
        case "line":
          page.drawLine({
            start: { x: operation.x1, y: flip(operation.y) },
            end: { x: operation.x2, y: flip(operation.y) },
            thickness: operation.thickness,
            color: pdfColor(operation.color),
          });
          break;
        case "logo":
          if (logo) {
            page.drawImage(logo, {
              x: operation.x,
              y: flip(operation.y + operation.height),
              width: operation.width,
              height: operation.height,
            });
          }
          break;
      }
    }
  }
  return await pdf.save();
}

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
