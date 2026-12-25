import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import { vClientSnapshot } from "../shared/invoice/model";
import { companyMutation, companyQuery, getOwned } from "./lib/functions";
import * as input from "./lib/input";

export const list = companyQuery({
  args: { search: v.string(), archived: v.boolean(), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { search, archived, paginationOpts }) => {
    const companyId = ctx.company._id;
    const term = search.trim();
    if (term) {
      return await ctx.db
        .query("clients")
        .withSearchIndex("search_name", (q) =>
          q.search("name", term).eq("companyId", companyId).eq("archived", archived),
        )
        .paginate(paginationOpts);
    }
    return await ctx.db
      .query("clients")
      .withIndex("by_company", (q) => q.eq("companyId", companyId).eq("archived", archived))
      .paginate(paginationOpts);
  },
});

export const get = companyQuery({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    // The id comes from the address bar, so a mistyped one means "not found", not a crash.
    const id = ctx.db.normalizeId("clients", args.id);
    const client = id && (await ctx.db.get("clients", id));
    return client && client.companyId === ctx.company._id ? client : null;
  },
});

export const create = companyMutation({
  args: { client: vClientSnapshot },
  returns: v.id("clients"),
  handler: async (ctx, { client }) => {
    return await ctx.db.insert("clients", {
      companyId: ctx.company._id,
      archived: false,
      ...input.client(client),
    });
  },
});

/** Issued documents keep the details they were issued with. Drafts pick up the change. */
export const update = companyMutation({
  args: { id: v.id("clients"), before: vClientSnapshot, after: vClientSnapshot },
  returns: v.null(),
  handler: async (ctx, { id, ...change }) => {
    const { name, address, email, phone, taxId } = await getOwned(ctx, "clients", id);
    const current = { name, address, email, phone, taxId };
    await ctx.db.patch("clients", id, input.client(input.changed(current, change)));
    return null;
  },
});

export const setArchived = companyMutation({
  args: { id: v.id("clients"), archived: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { id, archived }) => {
    await getOwned(ctx, "clients", id);
    await ctx.db.patch("clients", id, { archived });
    return null;
  },
});
