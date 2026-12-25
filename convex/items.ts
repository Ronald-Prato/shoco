import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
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

export const save = companyMutation({
  args: {
    id: v.optional(v.id("items")),
    description: v.string(),
    unitPriceCents: v.number(),
    currency: vCurrency,
    taxCategory: vTaxCategory,
  },
  returns: v.id("items"),
  handler: async (ctx, { id, description, unitPriceCents, currency, taxCategory }) => {
    const fields = {
      description: input.required(description, "description", LIMITS.description),
      unitPriceCents: input.integer(unitPriceCents, "unitPrice", 0, MAX_CENTS),
      currency,
      taxCategory,
    };
    if (id) {
      await getOwned(ctx, "items", id);
      await ctx.db.patch("items", id, fields);
      return id;
    }
    return await ctx.db.insert("items", {
      companyId: ctx.company._id,
      archived: false,
      ...fields,
    });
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
