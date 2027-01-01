/**
 * What each account can spend on voice notes, and what each note used. A note goes through
 * three steps, and each happens once: it opens and sets a credit aside, it is settled with
 * what it cost, and ten minutes later it is finished and counted in its day.
 */
import { creditsFor, WELCOME_CREDITS } from "../../shared/credits";
import { MAX_NOTE_SECONDS } from "../../shared/receipt/note";
import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { fail } from "./errors";
import { isOver, tally } from "./limits";
import { addUsage, Meter, noUsage, type Usage, USUAL_OUTPUT } from "./meter";

/** More than any note can take, with every wait and every retry. */
const NOTE_LIFE = 10 * 60_000;

const walletOf = (ctx: QueryCtx, userId: Id<"users">) =>
  ctx.db
    .query("credits")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();

/** Accounts from before there were credits get theirs the first time they need them. */
async function ownWallet(ctx: MutationCtx, userId: Id<"users">): Promise<Doc<"credits">> {
  const wallet = await walletOf(ctx, userId);
  if (wallet) return wallet;
  const id = await ctx.db.insert("credits", { userId, granted: WELCOME_CREDITS, used: 0 });
  return (await ctx.db.get("credits", id))!;
}

export async function creditsOf(ctx: QueryCtx, userId: Id<"users">) {
  const { granted, used } = (await walletOf(ctx, userId)) ?? { granted: WELCOME_CREDITS, used: 0 };
  return { granted, left: Math.max(0, granted - used) };
}

/** What the open notes of a business set aside. */
export async function heldBy(ctx: QueryCtx, companyId: Id<"companies">): Promise<number> {
  const open = ctx.db
    .query("voiceNotes")
    .withIndex("by_company_status", (q) => q.eq("companyId", companyId).eq("status", "open"));
  let held = 0;
  for await (const { credits } of open) held += credits;
  return held;
}

async function digest(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** At every sign-in. Whoever deleted the account and comes back finds the credits as they were. */
export async function giveWallet(ctx: MutationCtx, userId: Id<"users">, googleId: string) {
  const holder = await digest(`shoco:google:${googleId}`);
  const own = await walletOf(ctx, userId);
  if (own?.holder) return;
  if (own) return void (await ctx.db.patch("credits", own._id, { holder }));
  const before = await ctx.db
    .query("credits")
    .withIndex("by_holder", (q) => q.eq("holder", holder))
    .first();
  if (before) await ctx.db.patch("credits", before._id, { userId });
  else await ctx.db.insert("credits", { userId, holder, granted: WELCOME_CREDITS, used: 0 });
}

/** With the account. Only the digest and the two numbers stay. */
export async function leaveWallet(ctx: MutationCtx, userId: Id<"users">) {
  const wallet = await walletOf(ctx, userId);
  if (!wallet) return;
  if (wallet.holder) await ctx.db.patch("credits", wallet._id, { userId: undefined });
  else await ctx.db.delete("credits", wallet._id);
}

/** Never more than there are. Returns how many it took. */
async function take(ctx: MutationCtx, userId: Id<"users">, credits: number): Promise<number> {
  const { _id, granted, used } = await ownWallet(ctx, userId);
  const taken = Math.min(credits, Math.max(0, granted - used));
  if (taken !== 0) await ctx.db.patch("credits", _id, { used: used + taken });
  return taken;
}

export async function grant(ctx: MutationCtx, userId: Id<"users">, credits: number) {
  const { _id, granted, used } = await ownWallet(ctx, userId);
  const next = granted + credits;
  if (!Number.isSafeInteger(credits) || next < used) fail("invalidInput", "credits");
  await ctx.db.patch("credits", _id, { granted: next });
}

type Owner = { companyId: Id<"companies">; userId: Id<"users"> };

/** Sets a credit aside, so two devices cannot spend the same one. */
export async function openNote(
  ctx: MutationCtx,
  { companyId, userId }: Owner,
  key: string,
): Promise<Id<"voiceNotes">> {
  const before = await ctx.db
    .query("voiceNotes")
    .withIndex("by_company_key", (q) => q.eq("companyId", companyId).eq("key", key))
    .unique();
  if (before) return before._id;
  if ((await take(ctx, userId, 1)) < 1) fail("noCredits");
  const id = await ctx.db.insert("voiceNotes", {
    companyId,
    userId,
    key,
    status: "open",
    credits: 1,
    usage: noUsage(),
    finished: false,
  });
  await ctx.scheduler.runAfter(NOTE_LIFE, internal.voice.finish, { note: id });
  return id;
}

/** A note of this business that is still being recorded, or null. */
export async function openNoteOf(
  ctx: QueryCtx,
  { companyId }: Pick<Owner, "companyId">,
  id: Id<"voiceNotes"> | undefined,
): Promise<Doc<"voiceNotes"> | null> {
  const note = id ? await ctx.db.get("voiceNotes", id) : null;
  return note?.companyId === companyId && note.status === "open" && note.sentAt === undefined
    ? note
    : null;
}

/** Too many notes that cost money and no credits: the next ones go without the live text. */
export const mayFollow = async (ctx: MutationCtx, companyId: Id<"companies">) =>
  !(await isOver(ctx, "voiceFree", companyId));

export async function recordUsage(ctx: MutationCtx, id: Id<"voiceNotes">, usage: Usage) {
  const note = await ctx.db.get("voiceNotes", id);
  if (!note || note.finished) return;
  await ctx.db.patch("voiceNotes", id, { usage: addUsage(note.usage, usage) });
}

/** Charges a note that was understood, by its length. The others give their credit back. */
export async function settleNote(
  ctx: MutationCtx,
  note: Doc<"voiceNotes">,
  outcome: NonNullable<Doc<"voiceNotes">["outcome"]>,
  seconds = 0,
) {
  if (note.status !== "open") return;
  let { credits } = note;
  if (outcome === "heard") {
    const more = creditsFor(seconds) - credits;
    if (more > 0) credits += await take(ctx, note.userId, more);
  } else {
    // Of a deleted account there is nowhere to give it back to.
    const wallet = await walletOf(ctx, note.userId);
    if (wallet) await ctx.db.patch("credits", wallet._id, { used: wallet.used - credits });
    credits = 0;
    if (note.live) await tally(ctx, "voiceFree", note.companyId);
  }
  const status = outcome === "heard" ? "charged" : "free";
  await ctx.db.patch("voiceNotes", note._id, { status, outcome, credits });
}

/** Closes the count of a note: what nobody told is estimated, and it all goes to its day. */
export async function finishNote(ctx: MutationCtx, id: Id<"voiceNotes">) {
  const open = await ctx.db.get("voiceNotes", id);
  if (!open || open.finished) return;
  await settleNote(ctx, open, "lost");
  const note = (await ctx.db.get("voiceNotes", id))!;

  const meter = new Meter();
  const recorded = note.usage.transcribe.seconds;
  // It was not longer than from when it started to when it was sent, or than the longest one.
  const passed = ((note.sentAt ?? Number.POSITIVE_INFINITY) - note._creationTime) / 1000;
  const longest = Math.min(MAX_NOTE_SECONDS, Math.ceil(passed));
  // It was sent and there is no trace of it: the backend stopped halfway.
  if (note.sentAt !== undefined && note.usage.transcribe.calls === 0) {
    meter.transcribe(longest, true);
    meter.agent({ input: 3000, output: USUAL_OUTPUT }, true);
  }
  if (note.live) {
    const { seconds } = note.live;
    meter.live(seconds ?? (recorded || longest), seconds === undefined);
  }
  const usage = addUsage(note.usage, meter.usage);
  await ctx.db.patch("voiceNotes", id, { usage, finished: true });

  const day = new Date(note._creationTime).toISOString().slice(0, 10);
  const total = await ctx.db
    .query("voiceDays")
    .withIndex("by_day", (q) => q.eq("day", day))
    .unique();
  if (total) {
    await ctx.db.patch("voiceDays", total._id, {
      notes: total.notes + 1,
      credits: total.credits + note.credits,
      usage: addUsage(total.usage, usage),
    });
  } else {
    await ctx.db.insert("voiceDays", { day, notes: 1, credits: note.credits, usage });
  }
}
