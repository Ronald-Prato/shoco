/**
 * Lays a receipt out like the ticket of a thermal printer: a paper of 80 mm, as long
 * as it needs to be, with characters of one width in columns. The screen and the PDF
 * draw the same operations, as they do for invoices.
 */
import { encode } from "uqr";
import { formatDate, timeInAruba, todayInAruba } from "../dates";
import type { Layout, Operation } from "../invoice/layout";
import { type FontWeight, measure, sanitize, wrap } from "../invoice/text";
import { formatAmount, formatMoney, formatQuantity, lineTotal } from "../money";
import { RECEIPT_LABELS } from "./labels";
import type { ReceiptDocument } from "./model";

const FONT = "mono";
const INK = "#1B1B1B";
/** 80 mm in points. */
const WIDTH = 226.77;
const MARGIN = 13;
const INNER = WIDTH - 2 * MARGIN;
/** Characters in a row of normal text. */
export const COLUMNS = 42;
const SIZE = INNER / COLUMNS / 0.6;
const LEADING = 1.5;
const QR_SIZE = 84;
/** With less room than this for the descriptions, each one gets a row of its own. */
const MIN_DESCRIPTION = 14;

type TextStyle = { size?: number; weight?: FontWeight };

class Tape {
  readonly operations: Operation[] = [];
  y = MARGIN;

  private put(text: string, x: number, size: number, weight: FontWeight) {
    if (text) {
      this.operations.push({ type: "text", x, y: this.y + size, text, size, weight, color: INK });
    }
  }

  /** Text at a column, counted from zero. A negative one says where it ends, from the right. */
  row(parts: readonly (readonly [column: number, text: string])[], style: TextStyle = {}) {
    const { size = SIZE, weight = "regular" } = style;
    for (const [column, text] of parts) {
      const x =
        column < 0
          ? WIDTH - MARGIN - (-column - 1) * (INNER / COLUMNS) - measure(text, FONT, weight, size)
          : MARGIN + column * (INNER / COLUMNS);
      this.put(text, x, size, weight);
    }
    this.y += size * LEADING;
  }

  center(text: string, { size = SIZE, weight = "regular" }: TextStyle = {}) {
    for (const line of wrap(text, FONT, weight, size, INNER)) {
      this.put(line, (WIDTH - measure(line, FONT, weight, size)) / 2, size, weight);
      this.y += size * LEADING;
    }
  }

  /** From the left edge, in as many rows as it takes. */
  paragraph(text: string) {
    for (const line of wrap(text, FONT, "regular", SIZE, INNER)) this.row([[0, line]]);
  }

  /** At both ends of a row, or one under the other if they do not fit. */
  ends(left: string, right: string, style: TextStyle = {}) {
    const { size = SIZE, weight = "regular" } = style;
    const taken = measure(`${left}  ${right}`, FONT, weight, size);
    if (taken <= INNER) return this.row([[0, left], [LAST, right]], style); // prettier-ignore
    this.row([[0, left]], style);
    this.row([[LAST, right]], style);
  }

  rule() {
    this.gap(1);
    this.row([[0, "-".repeat(COLUMNS)]]);
    this.gap(1);
  }

  gap(points: number) {
    this.y += points;
  }

  qr(text: string) {
    const { data, size } = encode(text, { ecc: "M", border: 0 });
    const module = QR_SIZE / size;
    const left = (WIDTH - QR_SIZE) / 2;
    data.forEach((cells, row) => {
      for (let start = 0; start < size; start++) {
        if (!cells[start]) continue;
        let end = start;
        while (cells[end]) end++;
        this.operations.push({
          type: "rect",
          x: left + start * module,
          y: this.y + row * module,
          width: (end - start) * module,
          // A hair more than its row, so no light shows between two of them.
          height: module + 0.05,
          color: INK,
        });
        start = end;
      }
    });
    this.y += QR_SIZE;
  }
}

/** The right edge, as a column. */
const LAST = -1;

function drawLines(tape: Tape, { lines, language }: ReceiptDocument) {
  const labels = RECEIPT_LABELS[language];
  const rows = lines.map((line) => ({
    description: line.description,
    quantity: formatQuantity(line.quantityMilli, language),
    price: formatAmount(line.unitPriceCents, language),
    total: formatAmount(lineTotal(line.quantityMilli, line.unitPriceCents), language),
  }));
  const widest = (head: string, name: "quantity" | "price" | "total") =>
    Math.max(head.length, ...rows.map((row) => row[name].length));
  const quantity = widest(labels.quantity, "quantity") + 1;
  const amounts = widest(labels.unitPrice, "price") + widest(labels.total, "total");
  // Two spaces around the amounts, or one when the descriptions need the room.
  const space = COLUMNS - quantity - amounts - 4 >= MIN_DESCRIPTION ? 2 : 1;
  const total = widest(labels.total, "total") + space;
  const room = COLUMNS - quantity - amounts - 2 * space;
  const beside = room >= MIN_DESCRIPTION;

  const heads = { size: SIZE, weight: "bold" } as const;
  const description = labels.description.toUpperCase();
  if (beside) {
    tape.row(
      [
        [0, labels.quantity.toUpperCase()],
        [quantity, description.slice(0, room)],
        [LAST - total, labels.unitPrice.toUpperCase()],
        [LAST, labels.total.toUpperCase()],
      ],
      heads,
    );
  } else tape.ends(description, labels.total.toUpperCase(), heads);
  tape.rule();

  const widthOf = (columns: number) => (columns + 0.01) * (INNER / COLUMNS);
  for (const row of rows) {
    const [first = "", ...rest] = wrap(
      row.description,
      FONT,
      "regular",
      SIZE,
      widthOf(beside ? room : COLUMNS),
    );
    if (beside) {
      tape.row([
        [0, row.quantity],
        [quantity, first],
        [LAST - total, row.price],
        [LAST, row.total],
      ]);
      for (const line of rest) tape.row([[quantity, line]]);
    } else {
      for (const line of [first, ...rest]) tape.row([[0, line]]);
      tape.ends(`  ${row.quantity} x ${row.price}`, row.total);
    }
  }
}

export function layoutReceipt(receipt: ReceiptDocument): Layout {
  const { issuer, language, number, issuedAt } = receipt;
  const labels = RECEIPT_LABELS[language];
  const tape = new Tape();
  const name = issuer.tradeName ?? issuer.legalName;

  tape.gap(4);
  tape.center(name.toUpperCase(), { size: 15, weight: "bold" });
  tape.gap(2);
  if (name !== issuer.legalName) tape.center(issuer.legalName);
  tape.center(issuer.address);
  if (issuer.phone) tape.center(`${labels.phone}: ${issuer.phone}`);
  tape.center(`${labels.persoonsnummer}: ${issuer.persoonsnummer}`);
  if (issuer.kvkNumber) tape.center(`${labels.kvkNumber}: ${issuer.kvkNumber}`);

  if (receipt.voided) {
    tape.gap(4);
    tape.center(`*** ${labels.voided.toUpperCase()} ***`, { size: 13, weight: "bold" });
  }
  tape.rule();
  const date = formatDate(todayInAruba(issuedAt), language);
  tape.ends(`${labels.receipt.toUpperCase()}: ${number}`, `${labels.date.toUpperCase()}: ${date}`);
  tape.ends(
    `${labels.time.toUpperCase()}: ${timeInAruba(issuedAt)}`,
    labels.methods[receipt.method].toUpperCase(),
  );
  if (receipt.customer) tape.paragraph(`${labels.customer.toUpperCase()}: ${receipt.customer}`);
  tape.rule();
  drawLines(tape, receipt);
  tape.rule();
  tape.ends(
    labels.total.toUpperCase(),
    formatMoney(receipt.totalCents, receipt.currency, language),
    { size: 12, weight: "bold" },
  );
  tape.rule();
  tape.gap(2);
  tape.center(receipt.footer ?? labels.thanks.toUpperCase());
  if (receipt.url) {
    tape.gap(8);
    tape.qr(receipt.url);
    tape.gap(6);
    tape.center(number);
  }
  return {
    width: WIDTH,
    height: tape.y + MARGIN,
    font: FONT,
    title: `${labels.receipt} ${sanitize(number, FONT)}`,
    pages: [{ operations: tape.operations }],
  };
}
