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
import { LIMITS } from "@shared/limits";
import type { LineField } from "@shared/receipt/fields";
import { type ReceiptLine, receiptTotal, totalProblem } from "@shared/receipt/model";
import type { LineContent, NoteChanges, Sale } from "@shared/receipt/note";
import { UNSENT_PREFIX } from "@/features/editor/unsent";
import { newKey, newToken } from "@/lib/key";
import { tabStore } from "@/lib/storage";

/** What is typed, as it is typed. */
export type LineForm = { id: string; description: string; quantity: string; price: string };

export type ReceiptForm = {
  /** The language its numbers are typed in, even if the app changes to another later. */
  locale: NumberLocale;
  /** Both stay the same until the receipt exists, so pressing twice makes one. */
  key: string;
  token: string;
  lines: LineForm[];
  customer: string;
  /** Of the client that was chosen. A name that is typed is looked up with the receipt. */
  clientId?: Id<"clients">;
  currency: Currency;
  method: PaymentMethod;
  /** A voice note filled it in, so what is missing shows at once. */
  spoken?: boolean;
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
  customer: "",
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
            // Absent if it was typed before the app could print it.
            customer: form.customer ?? "",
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

/** What a voice note is about. Lines with nothing typed in are not there yet. */
export const toSale = ({ customer, currency, method, lines, locale }: ReceiptForm): Sale => ({
  customer,
  currency,
  method,
  lines: lines
    .filter((line) => !isUntouched(line))
    .map(({ id, description, quantity, price }) => ({
      id,
      description,
      quantityMilli: parseQuantity(quantity, locale),
      unitPriceCents: parseMoney(price),
    })),
});

/** Writes on the paper what a voice note says. The rest stays as it was typed. */
export function applyNote(
  form: ReceiptForm,
  { customer, currency, method, set, add, remove }: NoteChanges,
): ReceiptForm {
  const typed = ({ description, quantityMilli, unitPriceCents }: LineContent) => ({
    ...(description === undefined ? {} : { description }),
    ...(quantityMilli === undefined
      ? {}
      : { quantity: toInput(quantityMilli, QUANTITY_SCALE, form.locale) }),
    ...(unitPriceCents === undefined ? {} : { price: centsToInput(unitPriceCents, form.locale) }),
  });
  const kept = form.lines
    .filter((line) => !remove.includes(line.id) && !isUntouched(line))
    .map((line) => ({ ...line, ...typed(set.find(({ id }) => id === line.id) ?? {}) }));
  const lines = [...kept, ...add.map((content) => newLine(typed(content)))].slice(0, LIMITS.lines);
  return {
    ...form,
    customer: customer ?? form.customer,
    clientId: (customer ?? form.customer) === form.customer ? form.clientId : undefined,
    currency: currency ?? form.currency,
    method: method ?? form.method,
    lines: lines.length > 0 ? lines : [newLine()],
    spoken: true,
  };
}

/** Leaves this client on the paper that opens next, with whatever was typed on it. */
export function sellTo(
  companyId: Id<"companies">,
  client: { _id: Id<"clients">; name: string },
  currency: Currency,
  locale: NumberLocale,
): void {
  const store = saleStore(companyId);
  const form = store.read(locale) ?? newForm(currency, locale);
  store.write({ ...form, customer: client.name, clientId: client._id });
}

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
  const badCustomer = unprintable(form.customer).length > 0;
  const totalCents = receiptTotal(lines);
  const problem: Problem = errors.size > 0 || badCustomer ? null : totalProblem(totalCents);
  const valid = errors.size === 0 && !badCustomer && problem === null;
  const customer = form.customer.trim() || undefined;
  return { lines, customer, badCustomer, totalCents, errors, problem, valid };
}
