/** What a business sells, and the code that each thing is charged with. */
import { type Infer, v } from "convex/values";

export const vItemKind = v.union(v.literal("product"), v.literal("service"));
export type ItemKind = Infer<typeof vItemKind>;

/**
 * One sequence for products and services, so a code says one thing even if it was
 * registered as the other kind. Never used twice.
 */
export const formatCode = (code: number): string => String(code).padStart(4, "0");

/** Found by its code, with or without the zeros, and by its words. */
export const itemSearchText = (code: number, description: string): string =>
  `${formatCode(code)} ${code} ${description}`;
