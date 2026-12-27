import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import { vClientSnapshot } from "../shared/invoice/model";
import { LIMITS } from "../shared/limits";
import { nameKey } from "../shared/names";
import { internal } from "./_generated/api";
import { internalMutation } from "./_generated/server";
import { clientNamed } from "./lib/clients";
import { companyMutation, companyQuery, getOwned } from "./lib/functions";
import { searchTextOf } from "./lib/documents";
import * as input from "./lib/input";

const DRAFT_BATCH = 100;
const SUGGESTIONS = 3;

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

/** Who a name typed on a receipt is: a client that is saved, or some that look like it. */
export const match = companyQuery({
  args: { name: v.string() },
  handler: async (ctx, { name }) => {
    const term = name.trim();
    if (!term || term.length > LIMITS.name) return { known: false, similar: [] };
    if (await clientNamed(ctx, term)) return { known: true, similar: [] };
    const similar = await ctx.db
      .query("clients")
      .withSearchIndex("search_name", (q) =>
        q.search("name", term).eq("companyId", ctx.company._id).eq("archived", false),
      )
      .take(SUGGESTIONS);
    return { known: false, similar: similar.map(({ _id, name }) => ({ _id, name })) };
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
  handler: async (ctx, args) => {
    const client = input.client(args.client);
    return await ctx.db.insert("clients", {
      companyId: ctx.company._id,
      archived: false,
      ...client,
      nameKey: nameKey(client.name),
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
    const client = input.client(input.changed(current, change));
    await ctx.db.patch("clients", id, { ...client, nameKey: nameKey(client.name) });
    if (client.name === name) return null;
    await ctx.scheduler.runAfter(0, internal.clients.renameInDrafts, { id, cursor: null });
    return null;
  },
});

/** So that drafts are found by the new name. In batches: a client may have any number. */
export const renameInDrafts = internalMutation({
  args: { id: v.id("clients"), cursor: v.union(v.string(), v.null()) },
  returns: v.null(),
  handler: async (ctx, { id, cursor }) => {
    // Read here, so a batch that runs late still writes the latest name.
    const client = await ctx.db.get("clients", id);
    if (!client) return null;
    const drafts = await ctx.db
      .query("invoices")
      .withIndex("by_client_status", (q) => q.eq("clientId", id).eq("status", "draft"))
      .paginate({ numItems: DRAFT_BATCH, cursor });
    for (const draft of drafts.page) {
      // The draft of a credit note keeps the client that its invoice named.
      if (draft.client) continue;
      const searchText = searchTextOf(client.name, draft);
      await ctx.db.patch("invoices", draft._id, { searchText });
    }
    if (!drafts.isDone) {
      const next = { id, cursor: drafts.continueCursor };
      await ctx.scheduler.runAfter(0, internal.clients.renameInDrafts, next);
    }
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
