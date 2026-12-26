import { describe, expect, it } from "vitest";
import type { Sale } from "../shared/receipt/note";
import { changedFields } from "../shared/receipt/fields";
import { toChanges } from "./lib/noteAgent";

const line = (id: string, description: string, unitPriceCents: number | null, howMany = 1000) => ({
  id,
  description,
  quantityMilli: howMany,
  unitPriceCents,
});
const SALE: Sale = {
  customer: "Jon Doe",
  currency: "AWG",
  method: "cash",
  lines: [line("a", "Haircut", 3000), line("b", "Shampoo", null, 3000)],
};
const ITEMS = [{ description: "Shampoo", unitPriceCents: 1000, currency: "USD" as const }];
const NOTHING = { customer: null, currency: null, method: null, add: [], change: [], remove: [] };
const UNSAID = { quantity: null, price: null, price_is_for: "each" as const, saved_item: null };
const changes = (args: Partial<Parameters<typeof toChanges>[0]>) =>
  toChanges({ ...NOTHING, ...args }, { sale: SALE, items: ITEMS, usdRate: 18_000 });

describe("what the agent hears", () => {
  it("changes only what was said", () => {
    expect(changes({ change: [{ ...UNSAID, line: 1, description: null, price: 40 }] })).toEqual({
      set: [{ id: "a", unitPriceCents: 4000 }],
      add: [],
      remove: [],
    });
    expect(changes({ remove: [2], method: "bank", customer: "" })).toEqual({
      set: [],
      add: [],
      remove: ["b"],
      method: "bank",
      customer: "",
    });
  });

  it("splits a price for everything together, and never changes the total", () => {
    const of = (quantity: number, price: number) =>
      changes({
        add: [{ ...UNSAID, description: "Shirt", quantity, price, price_is_for: "all" }],
      });
    expect(of(2, 60)).toMatchObject({ add: [{ quantityMilli: 2000, unitPriceCents: 3000 }] });
    // Three times 33.33 is not a hundred.
    expect(of(3, 100)).toMatchObject({
      add: [{ description: "3 x Shirt", quantityMilli: 1000, unitPriceCents: 10_000 }],
    });
    // How many is on the paper already.
    const all = { ...UNSAID, description: null, price: 45, price_is_for: "all" as const };
    expect(changes({ change: [{ ...all, line: 2 }] })).toMatchObject({
      set: [{ id: "b", unitPriceCents: 1500 }],
    });
  });

  it("takes the price of a saved item only if there is no other", () => {
    const saved = { ...UNSAID, description: null, saved_item: 1 };
    expect(changes({ change: [{ ...saved, line: 2 }] })).toMatchObject({
      set: [{ id: "b", unitPriceCents: 1800 }],
    });
    expect(changes({ change: [{ ...saved, line: 1 }] })).toMatchObject({ set: [] });
    expect(changes({ currency: "USD", change: [{ ...saved, line: 2 }] })).toMatchObject({
      set: [{ id: "b", unitPriceCents: 1000 }],
    });
  });

  it("leaves out numbers that a receipt cannot have, and asks again for a line that is not there", () => {
    expect(
      changes({ add: [{ ...UNSAID, description: "Shirt", quantity: 0, price: -5 }] }),
    ).toMatchObject({ add: [{ description: "Shirt" }] });
    expect(changes({ remove: [3] })).toMatch(/no line 3/);
    expect(changes({ change: [{ ...UNSAID, line: 0, description: "x" }] })).toMatch(/no line 0/);
  });
});

describe("the blanks that change", () => {
  it("leaves out what the note only repeats", () => {
    const fields = changedFields(SALE, {
      customer: "Jon Doe",
      currency: "AWG",
      method: "card",
      set: [{ id: "a", description: "Haircut", unitPriceCents: 4000 }],
      add: [{ description: "Comb", unitPriceCents: 500 }],
      remove: ["b"],
    });
    expect([...fields]).toEqual([
      "method",
      "a.price",
      "b.description",
      "b.quantity",
      "b.price",
      "new.description",
      "new.price",
    ]);
  });
});
