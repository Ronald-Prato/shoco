/**
 * Voice notes that fill in a receipt. Neither the voice nor the text is kept, only what each
 * note used. See lib/credits.ts for what happens to its credits.
 */
import { v } from "convex/values";
import { vCurrency } from "../shared/invoice/model";
import { LIMITS } from "../shared/limits";
import {
  MAX_LIVE_TEXT,
  MAX_NOTE_BYTES,
  MAX_NOTE_SECONDS,
  type NoteChanges,
  type SavedItem,
  vNoteChanges,
  vSale,
} from "../shared/receipt/note";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { action, env, internalMutation, type MutationCtx } from "./_generated/server";
import {
  finishNote,
  mayFollow,
  openNote,
  openNoteOf,
  recordUsage,
  settleNote,
} from "./lib/credits";
import { fail } from "./lib/errors";
import { companyMutation, companyOf, requireUser } from "./lib/functions";
import * as input from "./lib/input";
import { limit } from "./lib/limits";
import { Meter, meteredOpenAI, secondsOf, vUsage } from "./lib/meter";
import { liveSecret, openAI, transcribe, understand } from "./lib/noteAgent";
import { pointAt } from "./lib/pointer";
import { vNoteOutcome } from "./schema";

/** Enough for the names that people say, and little for the model to read. */
const MAX_ITEMS = 150;

type Shop = { usdRate: number; items: SavedItem[] };
const vShop = {
  usdRate: v.number(),
  items: v.array(
    v.object({ description: v.string(), unitPriceCents: v.number(), currency: vCurrency }),
  ),
};
/** Absent in the app for Android up to 0.3.0, from before there were credits. */
const vNote = v.optional(v.id("voiceNotes"));

/** When the recording starts. It fails if there are no credits. */
export const start = companyMutation({
  args: { key: v.string() },
  returns: v.id("voiceNotes"),
  handler: async (ctx, { key }) => {
    await limit(ctx, "voiceStart", ctx.company._id);
    const owner = { companyId: ctx.company._id, userId: ctx.userId };
    return await openNote(ctx, owner, input.clientKey(key));
  },
});

/** The person closed it. It costs no credits, whether it was sent already or not. */
export const cancel = companyMutation({
  args: { note: v.id("voiceNotes") },
  returns: v.null(),
  handler: async (ctx, { note: id }) => {
    const note = await ctx.db.get("voiceNotes", id);
    if (note?.companyId === ctx.company._id) await settleNote(ctx, note, "cancelled");
    return null;
  },
});

/** How much sound the app sent to OpenAI for the live text. Only the first time counts. */
export const followed = companyMutation({
  args: {
    note: v.id("voiceNotes"),
    seconds: v.number(),
    /** Whether OpenAI said it or the app counted it, because the note was cancelled. */
    source: v.union(v.literal("openai"), v.literal("app")),
  },
  returns: v.null(),
  handler: async (ctx, { note: id, seconds, source }) => {
    const note = await ctx.db.get("voiceNotes", id);
    if (note?.companyId !== ctx.company._id || note.finished) return null;
    if (!note.live || note.live.seconds !== undefined) return null;
    // A little more than the longest note, for the time that it takes to stop.
    if (!(seconds >= 0 && seconds <= MAX_NOTE_SECONDS + 10)) fail("invalidInput", "voice");
    await ctx.db.patch("voiceNotes", id, { live: { seconds: Math.ceil(seconds), source } });
    return null;
  },
});

export const listen = action({
  args: { note: vNote, bytes: v.bytes(), type: v.string(), sale: vSale },
  returns: v.object({ transcript: v.string(), changes: v.union(vNoteChanges, v.null()) }),
  handler: async (
    ctx,
    { note: opened, bytes, type, sale },
  ): Promise<{ transcript: string; changes: NoteChanges | null }> => {
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_NOTE_BYTES) fail("invalidInput", "voice");
    if (!/^audio\/(webm|mp4|ogg)\b/.test(type)) fail("invalidInput", "voice");
    if (sale.lines.length > LIMITS.lines) fail("invalidInput", "lines");
    const { note, ...shop }: Shop & { note: Id<"voiceNotes"> } = await ctx.runMutation(
      internal.voice.allow,
      { note: opened, key: crypto.randomUUID() },
    );
    const meter = new Meter();
    const client = openAI(
      env.OPENAI_API_KEY,
      env.OPENAI_BASE_URL,
      meteredOpenAI(meter, bytes.byteLength),
    );
    const settle = async (outcome: "heard" | "nothing" | "failed"): Promise<boolean> => {
      const { usage } = meter;
      const seconds = usage.transcribe.seconds || secondsOf(bytes.byteLength);
      return await ctx.runMutation(internal.voice.settle, { note, outcome, seconds, usage });
    };
    let transcript: string;
    let changes: NoteChanges | null;
    try {
      transcript = await transcribe(client, { bytes, type }, shop.items);
      changes = transcript ? await understand(client, transcript, { sale, ...shop }) : null;
    } catch (error) {
      // Without the message, which may quote the note.
      console.error("A voice note failed", (error as Error).name);
      await settle("failed");
      fail("voiceFailed");
    }
    // What was cancelled meanwhile is free, so it is not given either.
    const kept = await settle(changes ? "heard" : "nothing");
    return { transcript, changes: kept ? changes : null };
  },
});

/** The key to write down a note while it is being said, or null if nothing would read it. */
export const follow = action({
  args: { note: vNote },
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, { note }): Promise<string | null> => {
    if (!env.JEV_API_KEY || !note) return null;
    const items: SavedItem[] | null = await ctx.runMutation(internal.voice.allowLive, { note });
    if (!items) return null;
    try {
      const secret = await liveSecret(openAI(env.OPENAI_API_KEY, env.OPENAI_BASE_URL), items);
      // Before the app has it, so no sound goes there without being counted.
      return (await ctx.runMutation(internal.voice.goLive, { note })) ? secret : null;
    } catch (error) {
      console.error("A voice note cannot be followed", (error as Error).name);
      return null;
    }
  },
});

/** The blanks that a note is about, from what has been said so far. It changes nothing. */
export const point = action({
  args: {
    note: vNote,
    transcript: v.string(),
    sale: vSale,
    /** The ones that it found before. */
    lit: v.array(v.string()),
  },
  returns: v.array(v.string()),
  handler: async (ctx, { note, transcript, sale, lit }): Promise<string[]> => {
    if (transcript.length > MAX_LIVE_TEXT) fail("invalidInput", "voice");
    if (sale.lines.length > LIMITS.lines) fail("invalidInput", "lines");
    if (!env.JEV_API_KEY || !note) return [];
    if (!(await ctx.runMutation(internal.voice.allowPoint, { note }))) return lit;
    const meter = new Meter();
    try {
      const jev = { apiKey: env.JEV_API_KEY, url: env.JEV_BASE_URL, meter };
      return await pointAt(jev, transcript, sale, new Set(lit));
    } catch (error) {
      // What was shimmering goes on until the next answer.
      console.error("Jev did not answer", (error as Error).name);
      return lit;
    } finally {
      await ctx.runMutation(internal.voice.record, { note, usage: meter.usage });
    }
  },
});

/** The caller of an action, which each of these checks again. */
async function caller(ctx: MutationCtx) {
  const userId = await requireUser(ctx);
  const company = (await companyOf(ctx, userId)) ?? fail("noCompany");
  return { userId, company, companyId: company._id };
}

const itemsOf = async (ctx: MutationCtx, companyId: Id<"companies">): Promise<SavedItem[]> =>
  (
    await ctx.db
      .query("items")
      .withIndex("by_company", (q) => q.eq("companyId", companyId).eq("archived", false))
      .order("desc")
      .take(MAX_ITEMS)
  ).map(({ description, unitPriceCents, currency }) => ({
    description,
    unitPriceCents,
    currency,
  }));

/** Lets a recording in. One that arrives late, or twice, is a new note with its own credits. */
export const allow = internalMutation({
  args: { note: vNote, key: v.string() },
  returns: v.object({ note: v.id("voiceNotes"), ...vShop }),
  handler: async (ctx, { note: opened, key }) => {
    const owner = await caller(ctx);
    const { company, companyId } = owner;
    // The app does not wait for this one any more.
    const before = opened && (await ctx.db.get("voiceNotes", opened));
    if (before && before.outcome === "cancelled") fail("voiceFailed");
    await limit(ctx, "voice", companyId);
    // Every note costs money, so all businesses together have a limit too.
    await limit(ctx, "voiceTotal", "all");
    const note = (await openNoteOf(ctx, owner, opened))?._id ?? (await openNote(ctx, owner, key));
    await ctx.db.patch("voiceNotes", note, { sentAt: Date.now() });
    return { note, usdRate: company.invoicing.usdRate, items: await itemsOf(ctx, companyId) };
  },
});

/** Null if this note goes without the live text. */
export const allowLive = internalMutation({
  args: { note: v.id("voiceNotes") },
  returns: v.union(vShop.items, v.null()),
  handler: async (ctx, { note: id }) => {
    const owner = await caller(ctx);
    const note = await openNoteOf(ctx, owner, id);
    if (!note || note.live || !(await mayFollow(ctx, owner.companyId))) return null;
    await limit(ctx, "voiceLive", owner.companyId);
    await limit(ctx, "voiceLiveTotal", "all");
    return await itemsOf(ctx, owner.companyId);
  },
});

/** Each note opens one live text. */
export const goLive = internalMutation({
  args: { note: v.id("voiceNotes") },
  returns: v.boolean(),
  handler: async (ctx, { note: id }) => {
    const note = await openNoteOf(ctx, await caller(ctx), id);
    if (!note || note.live) return false;
    await ctx.db.patch("voiceNotes", id, { live: {} });
    return true;
  },
});

/** Until it is settled: the last words may arrive after the recording was sent. */
export const allowPoint = internalMutation({
  args: { note: v.id("voiceNotes") },
  returns: v.boolean(),
  handler: async (ctx, { note: id }) => {
    const { companyId } = await caller(ctx);
    await limit(ctx, "voicePoint", companyId);
    const note = await ctx.db.get("voiceNotes", id);
    return note?.companyId === companyId && note.status === "open";
  },
});

export const record = internalMutation({
  args: { note: v.id("voiceNotes"), usage: vUsage },
  returns: v.null(),
  handler: async (ctx, { note, usage }) => {
    await recordUsage(ctx, note, usage);
    return null;
  },
});

/** What it used and what it costs, together or not at all. False if it was cancelled. */
export const settle = internalMutation({
  args: { note: v.id("voiceNotes"), outcome: vNoteOutcome, seconds: v.number(), usage: vUsage },
  returns: v.boolean(),
  handler: async (ctx, { note: id, outcome, seconds, usage }) => {
    await recordUsage(ctx, id, usage);
    const note = await ctx.db.get("voiceNotes", id);
    // It was cancelled, or the account was deleted meanwhile.
    if (note?.status !== "open") return false;
    await settleNote(ctx, note, outcome, seconds);
    return true;
  },
});

export const finish = internalMutation({
  args: { note: v.id("voiceNotes") },
  returns: v.null(),
  handler: async (ctx, { note }) => {
    await finishNote(ctx, note);
    return null;
  },
});
