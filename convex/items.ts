/** The inventory: the products and services that a business charges for. */
import { paginationOptsValidator } from "convex/server";
import { type Infer, v } from "convex/values";
import { vCurrency, vTaxCategory } from "../shared/invoice/model";
import { itemSearchText, vItemKind } from "../shared/items";
import { LIMITS } from "../shared/limits";
import { MAX_CENTS } from "../shared/money";
import { companyMutation, companyQuery, getOwned } from "./lib/functions";
import * as input from "./lib/input";

/** The newest code goes first. */
export const list = companyQuery({
  args: {
    search: v.string(),
    archived: v.boolean(),
    /** Absent for both. */
    kind: v.optional(vItemKind),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, { search, archived, kind, paginationOpts }) => {
    const companyId = ctx.company._id;
    const term = search.trim();
    if (term) {
      return await ctx.db
        .query("items")
        .withSearchIndex("search_text", (q) => {
          const found = q
            .search("searchText", term)
            .eq("companyId", companyId)
            .eq("archived", archived);
          return kind ? found.eq("kind", kind) : found;
        })
        .paginate(paginationOpts);
    }
    if (kind) {
      return await ctx.db
        .query("items")
        .withIndex("by_company_kind", (q) =>
          q.eq("companyId", companyId).eq("archived", archived).eq("kind", kind),
        )
        .order("desc")
        .paginate(paginationOpts);
    }
    return await ctx.db
      .query("items")
      .withIndex("by_company", (q) => q.eq("companyId", companyId).eq("archived", archived))
      .order("desc")
      .paginate(paginationOpts);
  },
});

const vItem = v.object({
  /** Absent from an app installed before there were kinds. */
  kind: v.optional(vItemKind),
  description: v.string(),
  unitPriceCents: v.number(),
  currency: vCurrency,
  taxCategory: vTaxCategory,
});

const clean = (item: Infer<typeof vItem>, code: number) => {
  const description = input.required(item.description, "description", LIMITS.description);
  return {
    ...item,
    kind: item.kind ?? "product",
    description,
    unitPriceCents: input.integer(item.unitPriceCents, "unitPrice", 0, MAX_CENTS),
    searchText: itemSearchText(code, description),
  };
};

/** Gives it the next code, in the same transaction. */
export const create = companyMutation({
  args: { item: vItem },
  returns: v.id("items"),
  handler: async (ctx, { item }) => {
    const { company } = ctx;
    const code = company.nextItem ?? 1;
    const row = clean(item, code);
    await ctx.db.patch("companies", company._id, { nextItem: code + 1 });
    return await ctx.db.insert("items", {
      companyId: company._id,
      code,
      archived: false,
      ...row,
    });
  },
});

export const update = companyMutation({
  args: { id: v.id("items"), before: vItem, after: vItem },
  returns: v.null(),
  handler: async (ctx, { id, ...change }) => {
    const item = await getOwned(ctx, "items", id);
    const { kind, description, unitPriceCents, currency, taxCategory } = item;
    const current = { kind, description, unitPriceCents, currency, taxCategory };
    await ctx.db.patch("items", id, clean(input.changed(current, change), item.code));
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
