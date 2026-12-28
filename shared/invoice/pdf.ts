/** Draws a layout as a PDF. Runs in the browser and in Convex actions. */
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, type PDFFont, type PDFImage, rgb } from "pdf-lib";
import { hexToRgb } from "./color";
import { FONT_DATA } from "./fonts/data";
import { type Layout, layoutInvoice } from "./layout";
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

/** Adds the pages of a layout, with the fonts they need. */
export async function drawLayout(pdf: PDFDocument, layout: Layout, logo?: PDFImage) {
  pdf.registerFontkit(fontkit);
  const family = FONT_DATA[layout.font];
  const fonts = new Map<FontWeight, PDFFont>();
  /** Only the weights that are used: each one adds to the size of the file. */
  const fontOf = async (weight: FontWeight) => {
    const font = fonts.get(weight) ?? (await pdf.embedFont(family[weight]));
    fonts.set(weight, font);
    return font;
  };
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
            font: await fontOf(operation.weight),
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
}

export function describe(
  pdf: PDFDocument,
  about: { title: string; author: string; subject: string; language: string; createdAt: number },
) {
  const createdAt = new Date(about.createdAt);
  pdf.setTitle(about.title, { showInWindowTitleBar: true });
  pdf.setAuthor(about.author);
  pdf.setSubject(about.subject);
  pdf.setLanguage(about.language);
  pdf.setProducer("Shoco");
  pdf.setCreator("Shoco");
  pdf.setCreationDate(createdAt);
  pdf.setModificationDate(createdAt);
}

export async function renderInvoicePdf(
  document: InvoiceDocument,
  options: { logo?: Logo; createdAt: number },
): Promise<Uint8Array> {
  const layout = layoutInvoice(document, options.logo);
  const pdf = await PDFDocument.create();
  const logo = options.logo ? await embedLogo(pdf, options.logo.bytes) : undefined;
  describe(pdf, {
    title: layout.title,
    author: document.issuer.legalName,
    subject: `${layout.title} · ${document.client.name}`,
    language: document.language,
    createdAt: options.createdAt,
  });
  await drawLayout(pdf, layout, logo);
  return await pdf.save();
}
