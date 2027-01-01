/** Credits for voice notes: how many are left, asking for more, and what they cost us. */
import { v } from "convex/values";
import { FEW_CREDITS } from "../shared/credits";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, internalQuery, type QueryCtx } from "./_generated/server";
import { creditsOf, grant as grantTo, heldBy } from "./lib/credits";
import { fail } from "./lib/errors";
import { companyMutation, companyQuery } from "./lib/functions";
import { limit } from "./lib/limits";
import { addUsage, noUsage, totalCost } from "./lib/meter";

const openRequest = (ctx: QueryCtx, companyId: Id<"companies">) =>
  ctx.db
    .query("creditRequests")
    .withIndex("by_company", (q) => q.eq("companyId", companyId).eq("answeredAt", undefined))
    .first();

export const get = companyQuery({
  args: {},
  returns: v.object({
    left: v.number(),
    granted: v.number(),
    /** Set aside by the notes that are being recorded or read, and not in `left`. */
    held: v.number(),
    requested: v.boolean(),
  }),
  handler: async (ctx) => ({
    ...(await creditsOf(ctx, ctx.userId)),
    held: await heldBy(ctx, ctx.company._id),
    requested: (await openRequest(ctx, ctx.company._id)) !== null,
  }),
});

/** Leaves word that somebody needs more. Asking twice is one request. */
export const request = companyMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { userId, company } = ctx;
    if (await openRequest(ctx, company._id)) return null;
    const { left } = await creditsOf(ctx, userId);
    if (left > FEW_CREDITS) fail("invalidInput", "credits");
    await limit(ctx, "askCredits", company._id);
    await ctx.db.insert("creditRequests", { companyId: company._id, userId, left });
    return null;
  },
});

/** From the dashboard or the CLI of Convex. It also answers what the business asked for. */
export const grant = internalMutation({
  args: { companyId: v.id("companies"), credits: v.number() },
  returns: v.object({ left: v.number(), granted: v.number() }),
  handler: async (ctx, { companyId, credits }) => {
    const company = (await ctx.db.get("companies", companyId)) ?? fail("notFound");
    await grantTo(ctx, company.ownerId, credits);
    const asked = await openRequest(ctx, companyId);
    if (asked) await ctx.db.patch("creditRequests", asked._id, { answeredAt: Date.now() });
    return await creditsOf(ctx, company.ownerId);
  },
});

type Total = Pick<Doc<"voiceDays">, "notes" | "credits" | "usage">;
const inDollars = ({ notes, credits, usage }: Total) => {
  const dollars = totalCost(usage) / 1e9;
  return {
    notes,
    credits,
    dollars,
    dollarsPerCredit: credits > 0 ? dollars / credits : null,
    /** The part that no provider told. */
    estimatedDollars: usage.estimated.cost / 1e9,
    usage,
  };
};

/** By day in UTC, to compare with the bills. A note counts ten minutes after it starts. */
export const costs = internalQuery({
  args: { from: v.optional(v.string()), to: v.optional(v.string()) },
  handler: async (ctx, { from = "", to = "9999" }) => {
    const days = await ctx.db
      .query("voiceDays")
      .withIndex("by_day", (q) => q.gte("day", from).lte("day", to))
      .order("desc")
      .take(400);
    const total = days.reduce<Total>(
      (sum, day) => ({
        notes: sum.notes + day.notes,
        credits: sum.credits + day.credits,
        usage: addUsage(sum.usage, day.usage),
      }),
      { notes: 0, credits: 0, usage: noUsage() },
    );
    return {
      total: inDollars(total),
      days: days.map((day) => ({ day: day.day, ...inDollars(day) })),
    };
  },
});
