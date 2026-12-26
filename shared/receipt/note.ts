/** What a voice note changes on the receipt that is on screen. Nothing here makes a receipt. */
import { type Infer, v } from "convex/values";
import { type Currency, vCurrency, vPaymentMethod } from "../invoice/model";
import { lineTotal, MAX_CENTS, QUANTITY_SCALE } from "../money";

/** Two minutes of voice are well below it. */
export const MAX_NOTE_BYTES = 3_000_000;
export const MAX_NOTE_SECONDS = 120;
/** Letters of what is being said. Two minutes of a fast voice fit. */
export const MAX_LIVE_TEXT = 4000;

/** What is on the paper now. Null for a number that is blank or cannot be read. */
export const vSale = v.object({
  customer: v.string(),
  currency: vCurrency,
  method: vPaymentMethod,
  lines: v.array(
    v.object({
      /** Made by the app. The changes come back with it. */
      id: v.string(),
      description: v.string(),
      quantityMilli: v.union(v.number(), v.null()),
      unitPriceCents: v.union(v.number(), v.null()),
    }),
  ),
});
export type Sale = Infer<typeof vSale>;

const vContent = {
  description: v.optional(v.string()),
  quantityMilli: v.optional(v.number()),
  unitPriceCents: v.optional(v.number()),
};
/** Only what the note says. Everything absent stays as it was typed. */
export const vNoteChanges = v.object({
  customer: v.optional(v.string()),
  currency: v.optional(vCurrency),
  method: v.optional(vPaymentMethod),
  set: v.array(v.object({ id: v.string(), ...vContent })),
  add: v.array(v.object(vContent)),
  remove: v.array(v.string()),
});
export type NoteChanges = Infer<typeof vNoteChanges>;
export type LineContent = NoteChanges["add"][number];

/** An item that the business saved, to complete a price that nobody said. */
export type SavedItem = {
  description: string;
  unitPriceCents: number;
  currency: Currency;
};

const MAX_QUANTITY_MILLI = 1_000_000 * QUANTITY_SCALE;

/** A quantity as it was said, in thousandths. Null if a receipt cannot have it. */
export function toQuantityMilli(quantity: number): number | null {
  const milli = Math.round(quantity * QUANTITY_SCALE);
  return milli >= 1 && milli <= MAX_QUANTITY_MILLI ? milli : null;
}

/** An amount as it was said, in cents. Null if a receipt cannot have it. */
export function toCents(amount: number): number | null {
  const cents = Math.round(amount * 100);
  return cents >= 0 && cents <= MAX_CENTS ? cents : null;
}

/**
 * The line for something whose price was said for all of it together: "three for a
 * hundred". If no price for each gives that total, it is sold as one thing.
 */
export function splitTotal(description: string, quantityMilli: number, totalCents: number) {
  const unitPriceCents = Math.round((totalCents * QUANTITY_SCALE) / quantityMilli);
  return lineTotal(quantityMilli, unitPriceCents) === totalCents
    ? { description, quantityMilli, unitPriceCents }
    : {
        description: `${quantityMilli / QUANTITY_SCALE} x ${description}`,
        quantityMilli: QUANTITY_SCALE,
        unitPriceCents: totalCents,
      };
}
