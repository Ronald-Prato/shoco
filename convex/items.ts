import { paginationOptsValidator } from "convex/server";
import { type Infer, v } from "convex/values";
import { vCurrency, vTaxCategory } from "../shared/invoice/model";
import { LIMITS } from "../shared/limits";
import { MAX_CENTS } from "../shared/money";
import { companyMutation, companyQuery, getOwned } from "./lib/functions";
import * as input from "./lib/input";

export const list = companyQuery({
  args: { search: v.string(), archived: v.boolean(), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { search, archived, paginationOpts }) => {
    const companyId = ctx.company._id;
    const term = search.trim();
    if (term) {
      return await ctx.db
        .query("items")
        .withSearchIndex("search_description", (q) =>
          q.search("description", term).eq("companyId", companyId).eq("archived", archived),
        )
        .paginate(paginationOpts);
    }
    return await ctx.db
      .query("items")
      .withIndex("by_company", (q) => q.eq("companyId", companyId).eq("archived", archived))
      .paginate(paginationOpts);
  },
});

const vItem = v.object({
  description: v.string(),
  unitPriceCents: v.number(),
  currency: vCurrency,
  taxCategory: vTaxCategory,
});

function clean(item: Infer<typeof vItem>): Infer<typeof vItem> {
  return {
    ...item,
    description: input.required(item.description, "description", LIMITS.description),
    unitPriceCents: input.integer(item.unitPriceCents, "unitPrice", 0, MAX_CENTS),
  };
}

export const create = companyMutation({
  args: { item: vItem },
  returns: v.id("items"),
  handler: async (ctx, { item }) => {
    return await ctx.db.insert("items", {
      companyId: ctx.company._id,
      archived: false,
      ...clean(item),
    });
  },
});

export const update = companyMutation({
  args: { id: v.id("items"), before: vItem, after: vItem },
  returns: v.null(),
  handler: async (ctx, { id, ...change }) => {
    const { description, unitPriceCents, currency, taxCategory } = await getOwned(ctx, "items", id);
    const current = { description, unitPriceCents, currency, taxCategory };
    await ctx.db.patch("items", id, clean(input.changed(current, change)));
    return null;
  },
});

export const setArchived = companyMutation({
  args: { id: v.id("items"), archived: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { id, archived }) => {
    await getOwned(ctx, "items", id);
    await ctx.db.patch("items", id, { archived });
    return null;
  },
});
