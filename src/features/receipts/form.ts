import type { Id } from "@convex/_generated/dataModel";
import type { Currency, PaymentMethod } from "@shared/invoice/model";
import { isBlank, unprintable } from "@shared/invoice/text";
import {
  centsToInput,
  lineTotal,
  type NumberLocale,
  parseMoney,
  parseQuantity,
  QUANTITY_SCALE,
  tidy,
  toInput,
} from "@shared/money";
import { type ReceiptLine, receiptTotal, totalProblem } from "@shared/receipt/model";
import { UNSENT_PREFIX } from "@/features/editor/unsent";
import { newKey, newToken } from "@/lib/key";
import { tabStore } from "@/lib/storage";

/** What is typed, as it is typed. */
export type LineForm = { id: string; description: string; quantity: string; price: string };
export type LineField = "description" | "quantity" | "price";

export type ReceiptForm = {
  /** The language its numbers are typed in, even if the app changes to another later. */
  locale: NumberLocale;
  /** Both stay the same until the receipt exists, so pressing twice makes one. */
  key: string;
  token: string;
  lines: LineForm[];
  currency: Currency;
  method: PaymentMethod;
};

export const newLine = (line: Partial<LineForm> = {}): LineForm => ({
  id: newKey(),
  description: "",
  quantity: "1",
  price: "",
  ...line,
});

/** The numbers of a line, written the way they were understood. */
export const tidyLine = (line: LineForm, from: NumberLocale, to = from): LineForm => ({
  ...line,
  quantity: tidy(
    line.quantity,
    (text) => parseQuantity(text, from),
    (milli) => toInput(milli, QUANTITY_SCALE, to),
  ),
  price: tidy(line.price, parseMoney, (cents) => centsToInput(cents, to)),
});

export const newForm = (currency: Currency, locale: NumberLocale): ReceiptForm => ({
  locale,
  key: newKey(),
  token: newToken(),
  lines: [newLine()],
  currency,
  method: "cash",
});

/** A sale half typed survives a reload or a look at another page. Signing out forgets it. */
export function saleStore(companyId: Id<"companies">) {
  const name = `${UNSENT_PREFIX}${companyId}.receipt`;
  return {
    /** Written the way this language does, whatever it was typed in. */
    read(locale: NumberLocale): ReceiptForm | null {
      try {
        const form = JSON.parse(tabStore.read(name) ?? "null") as ReceiptForm | null;
        return (
          form && {
            ...form,
            locale,
            lines: form.lines.map((line) => tidyLine(line, form.locale, locale)),
          }
        );
      } catch {
        return null;
      }
    },
    write: (form: ReceiptForm) => tabStore.write(name, JSON.stringify(form)),
    clear: () => tabStore.clear(name),
  };
}

/** Null while its numbers cannot be read. */
export function amountOf(line: LineForm, locale: NumberLocale): number | null {
  const quantity = parseQuantity(line.quantity, locale);
  const price = parseMoney(line.price);
  return quantity === null || price === null ? null : lineTotal(quantity, price);
}

export const isUntouched = ({ description, price }: LineForm) =>
  isBlank(description) && price.trim() === "";

type Problem = "zero" | "tooLarge" | null;

/** The sale, and what is wrong in it: fields by line, and the total. */
export function readForm(form: ReceiptForm) {
  const typed = form.lines.filter((line) => !isUntouched(line));
  // With nothing typed at all, the first line says what is missing.
  const used = typed.length > 0 ? typed : form.lines.slice(0, 1);
  const errors = new Map<string, LineField[]>();
  const lines = used.map((line): ReceiptLine => {
    const quantityMilli = parseQuantity(line.quantity, form.locale);
    const unitPriceCents = parseMoney(line.price);
    const wrong: LineField[] = [];
    if (isBlank(line.description) || unprintable(line.description).length > 0)
      wrong.push("description");
    if (!quantityMilli) wrong.push("quantity");
    if (unitPriceCents === null) wrong.push("price");
    if (wrong.length > 0) errors.set(line.id, wrong);
    return {
      description: line.description.trim(),
      quantityMilli: quantityMilli ?? 0,
      unitPriceCents: unitPriceCents ?? 0,
    };
  });
  const totalCents = receiptTotal(lines);
  const problem: Problem = errors.size > 0 ? null : totalProblem(totalCents);
  return { lines, totalCents, errors, problem, valid: errors.size === 0 && problem === null };
}
