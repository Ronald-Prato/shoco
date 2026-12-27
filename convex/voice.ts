/** Voice notes that fill in a receipt. Neither the voice nor the text is kept. */
import { v } from "convex/values";
import { vCurrency } from "../shared/invoice/model";
import { LIMITS } from "../shared/limits";
import {
  MAX_LIVE_TEXT,
  MAX_NOTE_BYTES,
  type SavedItem,
  vNoteChanges,
  vSale,
} from "../shared/receipt/note";
import { internal } from "./_generated/api";
import { action, env, internalMutation } from "./_generated/server";
import { fail } from "./lib/errors";
import { companyOf, requireUser } from "./lib/functions";
import { limit } from "./lib/limits";
import { liveSecret, openAI, transcribe, understand } from "./lib/noteAgent";
import { pointAt } from "./lib/pointer";

/** Enough for the names that people say, and little for the model to read. */
const MAX_ITEMS = 150;

type Shop = { usdRate: number; items: SavedItem[] };

export const listen = action({
  args: { bytes: v.bytes(), type: v.string(), sale: vSale },
  returns: v.object({ transcript: v.string(), changes: v.union(vNoteChanges, v.null()) }),
  handler: async (ctx, { bytes, type, sale }) => {
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_NOTE_BYTES) fail("invalidInput", "voice");
    if (!/^audio\/(webm|mp4|ogg)\b/.test(type)) fail("invalidInput", "voice");
    if (sale.lines.length > LIMITS.lines) fail("invalidInput", "lines");
    const shop: Shop = await ctx.runMutation(internal.voice.allow, { live: false });
    const client = openAI(env.OPENAI_API_KEY, env.OPENAI_BASE_URL);
    try {
      const transcript = await transcribe(client, { bytes, type }, shop.items);
      const changes = transcript
        ? await understand(client, transcript, { sale, items: shop.items, usdRate: shop.usdRate })
        : null;
      return { transcript, changes };
    } catch (error) {
      // Without the message, which may quote the note.
      console.error("A voice note failed", (error as Error).name);
      fail("voiceFailed");
    }
  },
});

/** The key to write down a note while it is being said, or null if nothing would read it. */
export const follow = action({
  args: {},
  returns: v.union(v.string(), v.null()),
  handler: async (ctx): Promise<string | null> => {
    if (!env.JEV_API_KEY) return null;
    const { items }: Shop = await ctx.runMutation(internal.voice.allow, { live: true });
    try {
      return await liveSecret(openAI(env.OPENAI_API_KEY, env.OPENAI_BASE_URL), items);
    } catch (error) {
      console.error("A voice note cannot be followed", (error as Error).name);
      return null;
    }
  },
});

/** The blanks that a note is about, from what has been said so far. It changes nothing. */
export const point = action({
  args: {
    transcript: v.string(),
    sale: vSale,
    /** The ones that it found before. */
    lit: v.array(v.string()),
  },
  returns: v.array(v.string()),
  handler: async (ctx, { transcript, sale, lit }): Promise<string[]> => {
    if (transcript.length > MAX_LIVE_TEXT) fail("invalidInput", "voice");
    if (sale.lines.length > LIMITS.lines) fail("invalidInput", "lines");
    await ctx.runMutation(internal.voice.allowPoint, {});
    if (!env.JEV_API_KEY) return [];
    try {
      const jev = { apiKey: env.JEV_API_KEY, url: env.JEV_BASE_URL };
      return await pointAt(jev, transcript, sale, new Set(lit));
    } catch (error) {
      // What was shimmering goes on until the next answer.
      console.error("Jev did not answer", (error as Error).name);
      return lit;
    }
  },
});

export const allowPoint = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const company = (await companyOf(ctx, await requireUser(ctx))) ?? fail("noCompany");
    await limit(ctx, "voicePoint", company._id);
    return null;
  },
});

/** Runs as the caller of the action, so it is where the caller is checked. */
export const allow = internalMutation({
  args: { live: v.boolean() },
  returns: v.object({
    usdRate: v.number(),
    items: v.array(
      v.object({
        description: v.string(),
        unitPriceCents: v.number(),
        currency: vCurrency,
      }),
    ),
  }),
  handler: async (ctx, { live }) => {
    const company = (await companyOf(ctx, await requireUser(ctx))) ?? fail("noCompany");
    await limit(ctx, live ? "voiceLive" : "voice", company._id);
    // Every note costs money, so all businesses together have a limit too.
    await limit(ctx, live ? "voiceLiveTotal" : "voiceTotal", "all");
    const items = await ctx.db
      .query("items")
      .withIndex("by_company", (q) => q.eq("companyId", company._id).eq("archived", false))
      .order("desc")
      .take(MAX_ITEMS);
    return {
      usdRate: company.invoicing.usdRate,
      items: items.map(({ description, unitPriceCents, currency }) => ({
        description,
        unitPriceCents,
        currency,
      })),
    };
  },
});
