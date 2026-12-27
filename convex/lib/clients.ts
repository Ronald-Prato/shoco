/** Who a business sells to, found by name. */
import { nameKey } from "../../shared/names";
import type { Doc, Id } from "../_generated/dataModel";
import type { CompanyMutationCtx, CompanyQueryCtx } from "./functions";

/** More people with exactly the same name do not matter: the first one is taken. */
const NAMESAKES = 20;

/** The client with this name, however it is typed. One in use goes before an archived one. */
export async function clientNamed(
  ctx: CompanyQueryCtx,
  name: string,
): Promise<Doc<"clients"> | null> {
  const key = nameKey(name);
  if (!key) return null;
  const clients = await ctx.db
    .query("clients")
    .withIndex("by_company_name", (q) => q.eq("companyId", ctx.company._id).eq("nameKey", key))
    .take(NAMESAKES);
  return clients.find(({ archived }) => !archived) ?? clients[0] ?? null;
}

/** The one with this name, saved now if there was none. Its details can come later. */
export async function clientOrNew(ctx: CompanyMutationCtx, name: string): Promise<Id<"clients">> {
  const known = await clientNamed(ctx, name);
  if (known) return known._id;
  return await ctx.db.insert("clients", {
    companyId: ctx.company._id,
    archived: false,
    name,
    nameKey: nameKey(name),
    address: "",
  });
}
