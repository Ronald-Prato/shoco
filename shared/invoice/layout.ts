/**
 * Lays an invoice out as drawing operations, in points, from the top left corner.
 *
 * The screen preview (SVG) and the PDF draw the same operations, so what the
 * user sees while typing is what the customer receives.
 */
import { formatDate } from "../dates";
import { formatAmount, formatMoney, formatQuantity, lineTotal, toAwg } from "../money";
import { accentText, INK, mix, MUTED, onColor, RULE, WHITE } from "./color";
import { DOCUMENT_LABELS } from "./labels";
import type { InvoiceDocument } from "./model";
import { type FontFamily, type FontWeight, measure, sanitize, wrap } from "./text";

export type Operation =
  | {
      type: "text";
      x: number;
      y: number;
      text: string;
      size: number;
      weight: FontWeight;
      color: string;
    }
  | { type: "rect"; x: number; y: number; width: number; height: number; color: string }
  | { type: "line"; x1: number; x2: number; y: number; color: string; thickness: number }
  | { type: "logo"; x: number; y: number; width: number; height: number };

export type Page = { operations: Operation[] };
export type Layout = {
  width: number;
  height: number;
  font: FontFamily;
  title: string;
  pages: Page[];
};
export type LogoSize = { width: number; height: number };

const PAPER = {
  a4: { width: 595.28, height: 841.89 },
  letter: { width: 612, height: 792 },
} as const;
const LOGO_HEIGHT = { s: 32, m: 46, l: 66 } as const;
const MARGIN = 48;
const FOOTER_HEIGHT = 58;
const BODY = 9.5;
const SMALL = 8;
const LEADING = 1.42;

type Align = "left" | "right" | "center";
type TextStyle = { size?: number; weight?: FontWeight; color?: string; align?: Align };

class Canvas {
  readonly pages: Page[] = [{ operations: [] }];
  y = MARGIN;

  constructor(
    readonly width: number,
    readonly height: number,
    readonly font: FontFamily,
  ) {}

  get left() {
    return MARGIN;
  }
  get right() {
    return this.width - MARGIN;
  }
  get bottom() {
    return this.height - FOOTER_HEIGHT;
  }

  add(operation: Operation) {
    this.pages[this.pages.length - 1]!.operations.push(operation);
  }

  /** `x` is the left edge, the right edge or the centre, depending on `align`. `y` is the baseline. */
  text(x: number, y: number, value: string, style: TextStyle = {}) {
    const { size = BODY, weight = "regular", color = INK, align = "left" } = style;
    const text = sanitize(value, this.font).replace(/\n/g, " ");
    if (!text) return;
    const width = align === "left" ? 0 : measure(text, this.font, weight, size);
    const start = align === "right" ? x - width : align === "center" ? x - width / 2 : x;
    this.add({ type: "text", x: start, y, text, size, weight, color });
  }

  rule(y: number, color = RULE, thickness = 0.75, x1 = this.left, x2 = this.right) {
    this.add({ type: "line", x1, x2, y, color, thickness });
  }

  wrap(text: string, width: number, style: TextStyle = {}): string[] {
    return wrap(text, this.font, style.weight ?? "regular", style.size ?? BODY, width);
  }

  /** Writes wrapped lines and returns the y where the next block may start. */
  lines(x: number, y: number, lines: readonly string[], style: TextStyle = {}): number {
    const size = style.size ?? BODY;
    lines.forEach((line, index) => this.text(x, y + size + index * size * LEADING, line, style));
    return y + lines.length * size * LEADING;
  }

  newPage() {
    this.pages.push({ operations: [] });
    this.y = MARGIN;
  }

  has(height: number): boolean {
    return this.y + height <= this.bottom;
  }
}

function fitLogo(logo: LogoSize, size: keyof typeof LOGO_HEIGHT): LogoSize {
  const scale = Math.min(LOGO_HEIGHT[size] / logo.height, 190 / logo.width);
  return { width: logo.width * scale, height: logo.height * scale };
}

function present(...values: (string | undefined)[]): string[] {
  return values.filter((value): value is string => Boolean(value?.trim()));
}

type Context = {
  canvas: Canvas;
  document: InvoiceDocument;
  logo: LogoSize | undefined;
  accent: string;
  labels: (typeof DOCUMENT_LABELS)["en"];
};

function displayName({ issuer }: InvoiceDocument): string {
  return issuer.tradeName?.trim() || issuer.legalName;
}

function documentTitle({ document, labels }: Context): string {
  return document.kind === "credit" ? labels.credit : labels.invoice;
}

function documentNumber({ document, labels }: Context): string {
  return document.number ?? labels.draft;
}

/** Logo on the left, title on the right, plenty of air. */
function drawCleanHeader(context: Context) {
  const { canvas, document, logo, accent } = context;
  const top = canvas.y;
  let leftBottom = top;
  if (logo) {
    const size = fitLogo(logo, document.branding.logoSize);
    canvas.add({ type: "logo", x: canvas.left, y: top, ...size });
    leftBottom = top + size.height;
  } else {
    const lines = canvas.wrap(displayName(document), 270, { size: 17, weight: "bold" });
    leftBottom = canvas.lines(canvas.left, top, lines, { size: 17, weight: "bold" });
  }
  canvas.text(canvas.right, top + 22, documentTitle(context), {
    size: 25,
    weight: "bold",
    color: accentText(accent),
    align: "right",
  });
  canvas.text(canvas.right, top + 39, documentNumber(context), {
    size: 11,
    weight: "medium",
    color: MUTED,
    align: "right",
  });
  canvas.y = Math.max(leftBottom, top + 44) + 30;
}

/** A full-width band in the accent colour. */
function drawBandHeader(context: Context) {
  const { canvas, document, logo, accent } = context;
  const height = 118;
  const color = onColor(accent);
  canvas.add({ type: "rect", x: 0, y: 0, width: canvas.width, height, color: accent });
  if (logo) {
    const size = fitLogo(logo, document.branding.logoSize);
    const pad = 9;
    const y = (height - size.height) / 2;
    canvas.add({
      type: "rect",
      x: canvas.left,
      y: y - pad,
      width: size.width + pad * 2,
      height: size.height + pad * 2,
      color: WHITE,
    });
    canvas.add({ type: "logo", x: canvas.left + pad, y, ...size });
  } else {
    const style = { size: 18, weight: "bold", color } as const;
    const lines = canvas.wrap(displayName(document), 270, style).slice(0, 3);
    canvas.lines(canvas.left, (height - lines.length * 18 * LEADING) / 2, lines, style);
  }
  canvas.text(canvas.right, 60, documentTitle(context), {
    size: 25,
    weight: "bold",
    color,
    align: "right",
  });
  canvas.text(canvas.right, 78, documentNumber(context), {
    size: 11,
    weight: "medium",
    color,
    align: "right",
  });
  canvas.y = height + 32;
}

/** Centred letterhead with double rules. */
function drawClassicHeader(context: Context) {
  const { canvas, document, logo, accent } = context;
  const middle = canvas.width / 2;
  if (logo) {
    const size = fitLogo(logo, document.branding.logoSize);
    canvas.add({ type: "logo", x: middle - size.width / 2, y: canvas.y, ...size });
    canvas.y += size.height + 12;
  }
  const nameStyle = { size: 17, weight: "bold", align: "center" } as const;
  const width = canvas.right - canvas.left;
  canvas.y = canvas.lines(
    middle,
    canvas.y,
    canvas.wrap(displayName(document), width, nameStyle),
    nameStyle,
  );
  canvas.y += 12;
  canvas.rule(canvas.y, accent, 1.5);
  canvas.rule(canvas.y + 3.5, accent, 0.5);
  canvas.text(middle, canvas.y + 27, `${documentTitle(context)}  ${documentNumber(context)}`, {
    size: 13,
    weight: "medium",
    color: accentText(accent),
    align: "center",
  });
  canvas.y += 48;
}

function drawParties({ canvas, document, labels }: Context) {
  const { issuer, client } = document;
  const gap = 20;
  const metaWidth = 168;
  const column = (canvas.right - canvas.left - metaWidth - gap * 2) / 2;
  const top = canvas.y;

  const block = (x: number, heading: string, name: string, details: string[]): number => {
    let y = canvas.lines(x, top, [heading], { size: SMALL, color: MUTED });
    y = canvas.lines(x, y + 3, canvas.wrap(name, column, { weight: "bold" }), { weight: "bold" });
    for (const detail of details) y = canvas.lines(x, y, canvas.wrap(detail, column));
    return y;
  };

  const issuerBottom = block(canvas.left, labels.from, issuer.legalName, [
    ...present(issuer.address),
    `${labels.persoonsnummer} ${issuer.persoonsnummer}`,
    ...(issuer.kvkNumber?.trim() ? [`KvK ${issuer.kvkNumber}`] : []),
    ...present(issuer.phone, issuer.email, issuer.website),
  ]);
  const clientBottom = block(canvas.left + column + gap, labels.billTo, client.name, [
    ...present(client.address),
    ...(client.taxId?.trim() ? [`${labels.taxId} ${client.taxId}`] : []),
    ...present(client.phone, client.email),
  ]);

  const date = (value: string | undefined) =>
    value ? formatDate(value, document.language) : undefined;
  const meta: [string, string | undefined][] = [
    [labels.issueDate, date(document.issueDate)],
    [labels.supplyDate, date(document.supplyDate)],
    [labels.dueDate, date(document.dueDate)],
    [labels.prepaidDate, date(document.prepaidDate)],
    [labels.creditOf, document.creditOfNumber],
  ];
  let metaY = top;
  const metaX = canvas.right - metaWidth;
  for (const [label, value] of meta) {
    if (!value) continue;
    canvas.text(metaX, metaY + BODY, label, { color: MUTED });
    canvas.text(canvas.right, metaY + BODY, value, { weight: "medium", align: "right" });
    metaY += BODY * 1.75;
  }
  if (document.reference?.trim()) {
    canvas.text(metaX, metaY + BODY, labels.reference, { color: MUTED });
    const lines = canvas.wrap(document.reference, metaWidth - 66, { weight: "medium" });
    metaY = canvas.lines(canvas.right, metaY, lines, { weight: "medium", align: "right" });
  }
  canvas.y = Math.max(issuerBottom, clientBottom, metaY) + 26;
}

function tableColumns(canvas: Canvas) {
  const amount = canvas.right - 8;
  const unitPrice = amount - 92;
  const quantity = unitPrice - 84;
  return {
    description: canvas.left + 8,
    quantity,
    unitPrice,
    amount,
    descriptionWidth: quantity - 48 - canvas.left,
  };
}

function drawTableHeader({ canvas, document, accent, labels }: Context) {
  const columns = tableColumns(canvas);
  const height = 23;
  const filled = document.branding.template !== "clean";
  if (filled) {
    canvas.add({
      type: "rect",
      x: canvas.left,
      y: canvas.y,
      width: canvas.right - canvas.left,
      height,
      color: mix(accent, WHITE, 0.9),
    });
  }
  const y = canvas.y + 14.5;
  const style = { size: SMALL, weight: "medium", color: filled ? INK : MUTED } as const;
  canvas.text(columns.description, y, labels.description, style);
  canvas.text(columns.quantity, y, labels.quantity, { ...style, align: "right" });
  canvas.text(columns.unitPrice, y, labels.unitPrice, { ...style, align: "right" });
  canvas.text(columns.amount, y, `${labels.amount} (${document.currency})`, {
    ...style,
    align: "right",
  });
  canvas.y += height;
  canvas.rule(canvas.y, filled ? mix(accent, WHITE, 0.6) : INK, filled ? 0.75 : 1);
}

function drawTable(context: Context) {
  const { canvas, document } = context;
  const columns = tableColumns(canvas);
  const locale = document.language;
  const padding = 8;
  drawTableHeader(context);
  for (const line of document.lines) {
    // The first typed line is the item; anything below it is detail.
    const [name = "", ...details] = line.description.split("\n");
    const rows = [
      ...canvas
        .wrap(name, columns.descriptionWidth, { weight: "medium" })
        .map((text) => ({ text, weight: "medium", color: INK }) as const),
      ...canvas
        .wrap(details.join("\n"), columns.descriptionWidth)
        .map((text) => ({ text, weight: "regular", color: MUTED }) as const),
    ];
    if (rows.length === 0) rows.push({ text: "", weight: "medium", color: INK });
    const rowHeight = BODY * LEADING;
    if (!canvas.has(padding * 2 + rowHeight * Math.min(rows.length, 3))) {
      canvas.newPage();
      drawTableHeader(context);
    }
    canvas.y += padding;
    const baseline = canvas.y + BODY;
    canvas.text(columns.quantity, baseline, formatQuantity(line.quantityMilli, locale), {
      align: "right",
    });
    canvas.text(columns.unitPrice, baseline, formatAmount(line.unitPriceCents, locale), {
      align: "right",
    });
    canvas.text(
      columns.amount,
      baseline,
      formatAmount(lineTotal(line.quantityMilli, line.unitPriceCents), locale),
      { align: "right", weight: "medium" },
    );
    for (const row of rows) {
      if (!canvas.has(rowHeight)) {
        canvas.newPage();
        drawTableHeader(context);
        canvas.y += padding;
      }
      canvas.text(columns.description, canvas.y + BODY, row.text, row);
      canvas.y += rowHeight;
    }
    canvas.y += padding - 3;
    canvas.rule(canvas.y);
  }
}

type Paragraph = { heading: string; text: string };

/** Flows paragraphs from the current position, breaking pages between lines. */
function drawParagraphs(canvas: Canvas, paragraphs: Paragraph[], width: number) {
  for (const { heading, text } of paragraphs) {
    const lines = canvas.wrap(text, width);
    if (!canvas.has(SMALL * LEADING + BODY * LEADING * Math.min(lines.length, 2))) canvas.newPage();
    canvas.y = canvas.lines(canvas.left, canvas.y, [heading], { size: SMALL, color: MUTED }) + 2;
    for (const line of lines) {
      if (!canvas.has(BODY * LEADING)) canvas.newPage();
      canvas.y = canvas.lines(canvas.left, canvas.y, [line]);
    }
    canvas.y += 14;
  }
}

function drawSummary({ canvas, document, accent, labels }: Context) {
  const { totals, language: locale, currency } = document;
  const rows: [string, string][] = [];
  if (totals.discountCents > 0) {
    const percent = formatQuantity(document.discountBps * 10, locale);
    rows.push([labels.subtotal, formatAmount(totals.subtotalCents, locale)]);
    rows.push([`${labels.discount} ${percent}%`, formatAmount(-totals.discountCents, locale)]);
  }
  const extra = present(
    currency === "AWG"
      ? undefined
      : `${labels.equivalent} ${formatMoney(toAwg(totals.totalCents, document.awgRate), "AWG", locale)}`,
    document.branding.showTaxNote ? labels.taxNote : undefined,
  );
  const rowHeight = 17;
  const totalHeight = 34;
  const height = 10 + rows.length * rowHeight + totalHeight + extra.length * 13;
  canvas.y += 8;
  if (!canvas.has(height)) canvas.newPage();

  const top = canvas.y;
  const boxLeft = canvas.right - 236;
  let y = top + 10;
  for (const [label, value] of rows) {
    canvas.text(boxLeft + 10, y + BODY, label, { color: MUTED });
    canvas.text(canvas.right - 8, y + BODY, value, { align: "right" });
    y += rowHeight;
  }
  canvas.add({
    type: "rect",
    x: boxLeft,
    y,
    width: canvas.right - boxLeft,
    height: totalHeight,
    color: document.branding.template === "band" ? accent : mix(accent, WHITE, 0.9),
  });
  const totalColor = document.branding.template === "band" ? onColor(accent) : INK;
  canvas.text(
    boxLeft + 10,
    y + 21.5,
    document.kind === "credit" ? labels.totalCredit : labels.total,
    {
      size: 11,
      weight: "medium",
      color: totalColor,
    },
  );
  canvas.text(canvas.right - 8, y + 22, formatMoney(totals.totalCents, currency, locale), {
    size: 14,
    weight: "bold",
    color: totalColor,
    align: "right",
  });
  y += totalHeight + 5;
  for (const text of extra) {
    canvas.text(canvas.right - 8, y + SMALL, text, { size: SMALL, color: MUTED, align: "right" });
    y += 13;
  }

  const paragraphs = (
    [
      [labels.creditReason, document.creditReason],
      [labels.payment, document.kind === "invoice" ? document.paymentInstructions : undefined],
      [labels.notes, document.notes],
    ] as const
  ).flatMap(([heading, text]) => (text?.trim() ? [{ heading, text }] : []));

  // Beside the total when it fits, below it otherwise.
  const besideWidth = boxLeft - canvas.left - 24;
  const besideHeight = paragraphs.reduce(
    (sum, { text }) =>
      sum + SMALL * LEADING + canvas.wrap(text, besideWidth).length * BODY * LEADING + 16,
    0,
  );
  const beside = top + 10 + besideHeight <= canvas.bottom;
  canvas.y = beside ? top + 10 : y + 14;
  drawParagraphs(canvas, paragraphs, beside ? besideWidth : canvas.right - canvas.left);
}

function drawFooters({ canvas, document, labels }: Context) {
  const { issuer } = document;
  const identity = [
    issuer.legalName,
    `${labels.persoonsnummer} ${issuer.persoonsnummer}`,
    ...(issuer.kvkNumber?.trim() ? [`KvK ${issuer.kvkNumber}`] : []),
  ].join("  ·  ");
  const width = canvas.right - canvas.left;
  const note = document.footer?.trim()
    ? canvas.wrap(document.footer, width, { size: SMALL }).slice(0, 2)
    : [];
  const total = canvas.pages.length;
  canvas.pages.forEach((page, index) => {
    const write = (x: number, y: number, value: string, align: Align) => {
      const text = sanitize(value, canvas.font).replace(/\n/g, " ");
      const textWidth = measure(text, canvas.font, "regular", SMALL);
      const start = align === "right" ? x - textWidth : align === "center" ? x - textWidth / 2 : x;
      page.operations.push({
        type: "text",
        x: start,
        y,
        text,
        size: SMALL,
        weight: "regular",
        color: MUTED,
      });
    };
    const base = canvas.height - 26;
    note.forEach((line, row) =>
      write(canvas.width / 2, base - 18 - (note.length - 1 - row) * 10, line, "center"),
    );
    const pageLabel = labels.page(index + 1, total);
    const room = width - measure(pageLabel, canvas.font, "regular", SMALL) - 16;
    write(canvas.left, base, canvas.wrap(identity, room, { size: SMALL })[0] ?? "", "left");
    write(canvas.right, base, pageLabel, "right");
  });
}

const HEADERS = { clean: drawCleanHeader, band: drawBandHeader, classic: drawClassicHeader };

export function layoutInvoice(document: InvoiceDocument, logo?: LogoSize): Layout {
  const { branding, language } = document;
  const { width, height } = PAPER[branding.paper];
  const canvas = new Canvas(width, height, branding.font);
  const context: Context = {
    canvas,
    document,
    logo,
    accent: branding.accent,
    labels: DOCUMENT_LABELS[language],
  };
  HEADERS[branding.template](context);
  drawParties(context);
  drawTable(context);
  drawSummary(context);
  drawFooters(context);
  return {
    width,
    height,
    font: branding.font,
    title: `${documentTitle(context)} ${documentNumber(context)}`,
    pages: canvas.pages,
  };
}
