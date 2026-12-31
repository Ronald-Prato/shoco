import { vGoogleProfile } from "@convex-dev/auth/methods/google/server";
import { v } from "convex/values";
import { TERMS_VERSION } from "../shared/legal";
import { env, internalMutation } from "./_generated/server";
import { giveWallet } from "./lib/credits";
import { fail } from "./lib/errors";
import { companyOf, userMutation, visitorQuery } from "./lib/functions";

const vGoogleMethod = v.object({ name: v.literal("google"), profile: vGoogleProfile });

export const createFromGoogle = internalMutation({
  args: { method: vGoogleMethod },
  returns: v.id("users"),
  handler: async (ctx, { method: { profile } }) => {
    const userId = await ctx.db.insert("users", {
      email: profile.email,
      name: profile.name,
      picture: profile.picture,
    });
    await giveWallet(ctx, userId, profile.id);
    return userId;
  },
});

/** Google is the source of truth for the name, email and picture. */
export const refreshFromGoogle = internalMutation({
  args: { method: vGoogleMethod, userId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, { method: { profile }, userId }) => {
    await ctx.db.patch("users", userId, {
      email: profile.email,
      name: profile.name,
      picture: profile.picture,
    });
    await giveWallet(ctx, userId, profile.id);
    return null;
  },
});

export const createForTests = internalMutation({
  args: { method: v.object({ name: v.literal("usernamePassword"), profile: v.object({}) }) },
  returns: v.id("users"),
  handler: async (ctx) => {
    if (env.TEST_SIGN_IN !== "enabled") fail("testSignInDisabled");
    return await ctx.db.insert("users", { name: "Test user", email: "test@example.com" });
  },
});

/** Decides where the app sends the visitor: landing, onboarding, new terms or dashboard. */
export const me = visitorQuery({
  args: {},
  handler: async (ctx) => {
    const { userId } = ctx;
    const user = userId && (await ctx.db.get("users", userId));
    if (!userId || !user) return null;
    const company = await companyOf(ctx, userId);
    const consent = await ctx.db
      .query("consents")
      .withIndex("by_user", (q) =>
        q.eq("userId", userId).eq("document", "terms").eq("version", TERMS_VERSION),
      )
      .first();
    return {
      name: user.name ?? null,
      email: user.email ?? null,
      picture: user.picture ?? null,
      hasCompany: company !== null,
      termsAccepted: consent !== null,
    };
  },
});

export const acceptTerms = userMutation({
  args: { version: v.string() },
  returns: v.null(),
  handler: async (ctx, { version }) => {
    if (version !== TERMS_VERSION) fail("termsRequired");
    const existing = await ctx.db
      .query("consents")
      .withIndex("by_user", (q) =>
        q.eq("userId", ctx.userId).eq("document", "terms").eq("version", version),
      )
      .first();
    if (!existing) {
      await ctx.db.insert("consents", {
        userId: ctx.userId,
        document: "terms",
        version,
        acceptedAt: Date.now(),
      });
    }
    return null;
  },
});
