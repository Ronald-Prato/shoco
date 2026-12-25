/**
 * Lays an invoice out as drawing operations, in points, from the top left corner.
 *
 * The screen preview (SVG) and the PDF draw the same operations, so what the
 * user sees while typing is what the customer receives.
 */
import { formatAmount, formatQuantity, lineTotal } from "../money";
import { accentText, INK, mix, MUTED, onColor, RULE, WHITE } from "./color";
import { type DocumentFacts, documentFacts, type Fact, type Party } from "./facts";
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
const BODY = 9.5;
const SMALL = 8;
const LEADING = 1.42;
const META_ROW = BODY * 1.75;
const FOOTER_ROW = 10;

type Align = "left" | "right" | "center";
type TextStyle = { size?: number; weight?: FontWeight; color?: string; align?: Align };

class Canvas {
  readonly pages: Page[] = [{ operations: [] }];
  /** Where the next thing goes: columns side by side go back to a page that has others after. */
  page = 0;
  y = MARGIN;

  constructor(
    readonly width: number,
    readonly height: number,
    readonly font: FontFamily,
    /** What the foot of every page takes. */
    readonly footerHeight: number,
  ) {}

  get left() {
    return MARGIN;
  }
  get right() {
    return this.width - MARGIN;
  }
  get bottom() {
    return this.height - this.footerHeight;
  }

  add(operation: Operation) {
    this.pages[this.page]!.operations.push(operation);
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

  /** Writes wrapped lines from the current position, going on to the next page when one is full. */
  flow(x: number, lines: readonly string[], style: TextStyle = {}) {
    const leading = (style.size ?? BODY) * LEADING;
    for (const line of lines) {
      if (!this.has(leading)) this.newPage();
      this.y = this.lines(x, this.y, [line], style);
    }
  }

  /** Draws columns that start at the same height, and goes on below the longest one. */
  columns(draws: readonly (() => void)[]) {
    const { page, y } = this;
    const ends = draws.map((draw) => {
      this.page = page;
      this.y = y;
      draw();
      return { page: this.page, y: this.y };
    });
    this.page = Math.max(...ends.map((end) => end.page));
    this.y = Math.max(...ends.filter((end) => end.page === this.page).map((end) => end.y));
  }

  newPage() {
    this.page += 1;
    this.pages[this.page] ??= { operations: [] };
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

type Context = {
  canvas: Canvas;
  document: InvoiceDocument;
  logo: LogoSize | undefined;
  accent: string;
  labels: (typeof DOCUMENT_LABELS)["en"];
  facts: DocumentFacts;
};

function displayName({ issuer }: InvoiceDocument): string {
  return issuer.tradeName?.trim() || issuer.legalName;
}

/** Logo on the left, title on the right, plenty of air. */
function drawCleanHeader(context: Context) {
  const { canvas, document, logo, accent, facts } = context;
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
  canvas.text(canvas.right, top + 22, facts.title, {
    size: 25,
    weight: "bold",
    color: accentText(accent),
    align: "right",
  });
  canvas.text(canvas.right, top + 39, facts.number, {
    size: 11,
    weight: "medium",
    color: MUTED,
    align: "right",
  });
  canvas.y = Math.max(leftBottom, top + 44) + 30;
}

/** A full-width band in the accent colour. */
function drawBandHeader(context: Context) {
  const { canvas, document, logo, accent, facts } = context;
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
    // Three lines fit at most, so a long name is written smaller.
    const fit = [18, 14, 11, 8].map((size) => {
      const style = { size, weight: "bold", color } as const;
      return { style, lines: canvas.wrap(displayName(document), 270, style) };
    });
    const { style, lines } = fit.find(({ lines }) => lines.length <= 3) ?? fit.at(-1)!;
    canvas.lines(canvas.left, (height - lines.length * style.size * LEADING) / 2, lines, style);
  }
  canvas.text(canvas.right, 60, facts.title, {
    size: 25,
    weight: "bold",
    color,
    align: "right",
  });
  canvas.text(canvas.right, 78, facts.number, {
    size: 11,
    weight: "medium",
    color,
    align: "right",
  });
  canvas.y = height + 32;
}

/** Centred letterhead with double rules. */
function drawClassicHeader(context: Context) {
  const { canvas, document, logo, accent, facts } = context;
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
  canvas.text(middle, canvas.y + 27, `${facts.title}  ${facts.number}`, {
    size: 13,
    weight: "medium",
    color: accentText(accent),
    align: "center",
  });
  canvas.y += 48;
}

function drawParties({ canvas, facts }: Context) {
  const gap = 20;
  const metaWidth = 168;
  const column = (canvas.right - canvas.left - metaWidth - gap * 2) / 2;
  const party = (x: number, { heading, name, details }: Party) => {
    canvas.flow(x, [heading], { size: SMALL, color: MUTED });
    canvas.y += 3;
    canvas.flow(x, canvas.wrap(name, column, { weight: "bold" }), { weight: "bold" });
    for (const detail of details) canvas.flow(x, canvas.wrap(detail, column));
  };
  const meta = ({ label, value }: Fact) => {
    const x = canvas.right - metaWidth;
    const style = { weight: "medium", align: "right" } as const;
    const room = metaWidth - measure(label, canvas.font, "regular", BODY) - 8;
    const beside = measure(sanitize(value, canvas.font), canvas.font, "medium", BODY) <= room;
    if (!canvas.has(META_ROW)) canvas.newPage();
    canvas.text(x, canvas.y + BODY, label, { color: MUTED });
    if (beside) canvas.text(canvas.right, canvas.y + BODY, value, style);
    canvas.y += BODY * LEADING;
    if (!beside) canvas.flow(canvas.right, canvas.wrap(value, metaWidth, style), style);
    canvas.y += META_ROW - BODY * LEADING;
  };
  canvas.columns([
    () => party(canvas.left, facts.issuer),
    () => party(canvas.left + column + gap, facts.client),
    () => facts.meta.forEach(meta),
  ]);
  canvas.y += 26;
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

const TABLE_HEADER = 23;

function drawTableHeader({ canvas, document, accent, labels }: Context) {
  const columns = tableColumns(canvas);
  const height = TABLE_HEADER;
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
  // Never a header alone at the foot of a page.
  if (!canvas.has(TABLE_HEADER + padding * 2 + BODY * LEADING * 3)) canvas.newPage();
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

/** Flows paragraphs from the current position, breaking pages between lines. */
function drawParagraphs(canvas: Canvas, paragraphs: readonly Fact[], width: number) {
  for (const { label, value } of paragraphs) {
    const lines = canvas.wrap(value, width);
    if (!canvas.has(SMALL * LEADING + BODY * LEADING * Math.min(lines.length, 2))) canvas.newPage();
    canvas.y = canvas.lines(canvas.left, canvas.y, [label], { size: SMALL, color: MUTED }) + 2;
    canvas.flow(canvas.left, lines);
    canvas.y += 14;
  }
}

function drawSummary({ canvas, document, accent, facts }: Context) {
  const { sums, total, remarks, paragraphs } = facts;
  const rowHeight = 17;
  const totalHeight = 34;
  const height = 10 + sums.length * rowHeight + totalHeight + remarks.length * 13;
  canvas.y += 8;
  if (!canvas.has(height)) canvas.newPage();

  const top = canvas.y;
  const boxLeft = canvas.right - 236;
  let y = top + 10;
  for (const { label, value } of sums) {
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
  canvas.text(boxLeft + 10, y + 21.5, total.label, {
    size: 11,
    weight: "medium",
    color: totalColor,
  });
  canvas.text(canvas.right - 8, y + 22, total.value, {
    size: 14,
    weight: "bold",
    color: totalColor,
    align: "right",
  });
  y += totalHeight + 5;
  for (const text of remarks) {
    canvas.text(canvas.right - 8, y + SMALL, text, { size: SMALL, color: MUTED, align: "right" });
    y += 13;
  }

  // Beside the total when it fits, below it otherwise.
  const besideWidth = boxLeft - canvas.left - 24;
  const besideHeight = paragraphs.reduce(
    (sum, { value }) =>
      sum + SMALL * LEADING + canvas.wrap(value, besideWidth).length * BODY * LEADING + 16,
    0,
  );
  const beside = top + 10 + besideHeight <= canvas.bottom;
  canvas.y = beside ? top + 10 : y + 14;
  drawParagraphs(canvas, paragraphs, beside ? besideWidth : canvas.right - canvas.left);
}

/** Everything on the foot of a page, wrapped. The pages need its height from the start. */
function footerOf(document: InvoiceDocument, facts: DocumentFacts, width: number) {
  const { font } = document.branding;
  const fit = (text: string, room: number) => wrap(text, font, "regular", SMALL, room);
  const note = fit(facts.footer, width);
  const identity = fit(facts.identity, width - 80);
  const gap = note.length > 0 ? 8 : 0;
  return { note, identity, gap, height: 34 + (note.length + identity.length) * FOOTER_ROW + gap };
}

function drawFooters({ canvas, labels }: Context, footer: ReturnType<typeof footerOf>) {
  const total = canvas.pages.length;
  canvas.pages.forEach((page, index) => {
    const write = (x: number, y: number, text: string, align: Align) => {
      const width = measure(text, canvas.font, "regular", SMALL);
      const start = align === "right" ? x - width : align === "center" ? x - width / 2 : x;
      const style = { size: SMALL, weight: "regular", color: MUTED } as const;
      page.operations.push({ type: "text", x: start, y, text, ...style });
    };
    const last = canvas.height - 26;
    const { note, identity, gap } = footer;
    const first = last - (identity.length - 1) * FOOTER_ROW;
    identity.forEach((line, row) => write(canvas.left, first + row * FOOTER_ROW, line, "left"));
    const top = first - gap - note.length * FOOTER_ROW;
    note.forEach((line, row) => write(canvas.width / 2, top + row * FOOTER_ROW, line, "center"));
    write(canvas.right, last, labels.page(index + 1, total), "right");
  });
}

const HEADERS = { clean: drawCleanHeader, band: drawBandHeader, classic: drawClassicHeader };

export function layoutInvoice(document: InvoiceDocument, logo?: LogoSize): Layout {
  const { branding, language } = document;
  const { width, height } = PAPER[branding.paper];
  const facts = documentFacts(document);
  const footer = footerOf(document, facts, width - MARGIN * 2);
  const canvas = new Canvas(width, height, branding.font, footer.height);
  const context: Context = {
    canvas,
    document,
    logo,
    accent: branding.accent,
    labels: DOCUMENT_LABELS[language],
    facts,
  };
  HEADERS[branding.template](context);
  drawParties(context);
  drawTable(context);
  drawSummary(context);
  drawFooters(context, footer);
  return {
    width,
    height,
    font: branding.font,
    title: `${facts.title} ${facts.number}`,
    pages: canvas.pages,
  };
}
