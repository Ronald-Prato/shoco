/**
 * The only way to define public functions. Each builder resolves who is calling
 * before the handler runs, so a handler can never forget to check.
 */
import { getAuthUserId } from "@convex-dev/auth/server";
import { customCtx, customMutation, customQuery } from "convex-helpers/server/customFunctions";
import type { Doc, Id } from "../_generated/dataModel";
import { mutation, type MutationCtx, query, type QueryCtx } from "../_generated/server";
import { fail } from "./errors";

export async function requireUser(ctx: QueryCtx): Promise<Id<"users">> {
  return (await getAuthUserId(ctx)) ?? fail("signedOut");
}

export async function companyOf(
  ctx: QueryCtx,
  userId: Id<"users">,
): Promise<Doc<"companies"> | null> {
  return await ctx.db
    .query("companies")
    .withIndex("by_owner", (q) => q.eq("ownerId", userId))
    .unique();
}

async function requireCompany(ctx: QueryCtx) {
  const userId = await requireUser(ctx);
  const company = (await companyOf(ctx, userId)) ?? fail("noCompany");
  return { userId, company };
}

/** No sign-in needed. Use only for data meant to be public. */
export const publicQuery = query;

/** `ctx.userId` is null when signed out, so the app can render its landing page. */
export const visitorQuery = customQuery(
  query,
  customCtx(async (ctx) => ({ userId: await getAuthUserId(ctx) })),
);
export const userMutation = customMutation(
  mutation,
  customCtx(async (ctx) => ({ userId: await requireUser(ctx) })),
);

/** `ctx.company` is the company of the signed-in user. Every row read must belong to it. */
export const companyQuery = customQuery(query, customCtx(requireCompany));
export const companyMutation = customMutation(mutation, customCtx(requireCompany));

type CompanyScope = { userId: Id<"users">; company: Doc<"companies"> };
export type CompanyQueryCtx = QueryCtx & CompanyScope;
export type CompanyMutationCtx = MutationCtx & CompanyScope;

type OwnedTable = "clients" | "items" | "invoices" | "payments" | "receipts";

/** Loads a row of the caller's company. Rows of other companies look like missing ones. */
export async function getOwned<Table extends OwnedTable>(
  ctx: CompanyQueryCtx,
  table: Table,
  id: Id<Table>,
): Promise<Doc<Table>> {
  const row = await ctx.db.get(table, id);
  const owner = (row as { companyId: Id<"companies"> } | null)?.companyId;
  if (!row || owner !== ctx.company._id) fail("notFound");
  return row;
}
