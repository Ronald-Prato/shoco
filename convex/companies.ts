import { type Infer, v } from "convex/values";
import type { Change } from "../shared/changes";
import { addMonths, monthOf, todayInAruba } from "../shared/dates";
import {
  type Branding,
  DEFAULT_BRANDING,
  MAX_LOGO_BYTES,
  USD_PEG,
  vBranding,
  vDocumentLanguage,
  vIssuer,
} from "../shared/invoice/model";
import { TERMS_VERSION } from "../shared/legal";
import { LIMITS } from "../shared/limits";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { action, internalMutation, type MutationCtx } from "./_generated/server";
import { logoView } from "./lib/documents";
import { fail } from "./lib/errors";
import {
  companyMutation,
  companyOf,
  companyQuery,
  requireUser,
  userMutation,
} from "./lib/functions";
import { readImage } from "./lib/image";
import * as input from "./lib/input";
import { limit } from "./lib/limits";
import { vInvoicing, vLogo, vTaxSettings } from "./schema";

export const get = companyQuery({
  args: {},
  handler: async ({ company, ...ctx }) => {
    const { _id, issuer, branding, invoicing, tax, nextInvoice, nextCredit } = company;
    return {
      _id,
      issuer,
      branding,
      invoicing,
      tax,
      taxHistory: company.taxHistory,
      nextInvoice,
      nextCredit,
      nextItem: company.nextItem ?? 1,
      lastInvoiceDate: company.lastInvoiceDate ?? null,
      lastCreditDate: company.lastCreditDate ?? null,
      logo: await logoView(ctx, company.logo),
      logoId: company.logo?.storageId ?? null,
    };
  },
});

export const create = userMutation({
  /** The language of its documents until the settings say another. */
  args: { issuer: vIssuer, language: v.optional(vDocumentLanguage) },
  returns: v.id("companies"),
  handler: async (ctx, { issuer, language = "en" }) => {
    if (await companyOf(ctx, ctx.userId)) fail("companyExists");
    const consent = await ctx.db
      .query("consents")
      .withIndex("by_user", (q) =>
        q.eq("userId", ctx.userId).eq("document", "terms").eq("version", TERMS_VERSION),
      )
      .first();
    if (!consent) fail("termsRequired");
    return await ctx.db.insert("companies", {
      ownerId: ctx.userId,
      issuer: input.issuer(issuer),
      branding: DEFAULT_BRANDING,
      invoicing: {
        prefix: "INV-",
        creditPrefix: "CN-",
        termsDays: 30,
        currency: "AWG",
        language,
        usdRate: USD_PEG,
      },
      tax: { regime: "standard", basis: "cash" },
      taxHistory: [],
      nextInvoice: 1,
      nextCredit: 1,
    });
  },
});

export const updateIssuer = companyMutation({
  args: { before: vIssuer, after: vIssuer },
  returns: v.null(),
  handler: async (ctx, change) => {
    const issuer = input.issuer(input.changed(ctx.company.issuer, change));
    await ctx.db.patch("companies", ctx.company._id, { issuer });
    return null;
  },
});

const vInvoicingForm = vInvoicing.extend({ nextInvoice: v.number() });

export const updateInvoicing = companyMutation({
  args: { before: vInvoicingForm, after: vInvoicingForm },
  returns: v.null(),
  handler: async (ctx, change) => {
    const { company } = ctx;
    const current = { ...company.invoicing, nextInvoice: company.nextInvoice };
    const { nextInvoice, ...invoicing } = input.changed(current, change);
    input.integer(nextInvoice, "nextInvoice", 1, 99_999_999);
    // Once an invoice exists the sequence may not jump, or it would stop being consecutive.
    if (company.lastInvoiceDate !== undefined && nextInvoice !== company.nextInvoice) {
      fail("invalidInput", "nextInvoice");
    }
    if (invoicing.prefix.trim().toLowerCase() === invoicing.creditPrefix.trim().toLowerCase()) {
      fail("invalidInput", "prefix");
    }
    await ctx.db.patch("companies", company._id, {
      nextInvoice,
      invoicing: {
        prefix: input.prefix(invoicing.prefix, "prefix"),
        creditPrefix:
          input.prefix(invoicing.creditPrefix, "creditPrefix") ||
          fail("invalidInput", "creditPrefix"),
        termsDays: input.integer(invoicing.termsDays, "termsDays", 0, 365),
        currency: invoicing.currency,
        language: invoicing.language,
        usdRate: input.usdRate(invoicing.usdRate),
        paymentInstructions: input.printedOptional(
          invoicing.paymentInstructions,
          "paymentInstructions",
          LIMITS.text,
        ),
        footer: input.printedOptional(invoicing.footer, "footer", LIMITS.footer),
      },
    });
    return null;
  },
});

/** From this month on, or for every month when the earlier settings were a mistake. */
export const updateTax = companyMutation({
  args: {
    before: vTaxSettings,
    after: vTaxSettings,
    from: v.union(v.literal("now"), v.literal("always")),
  },
  returns: v.null(),
  handler: async (ctx, { from, ...change }) => {
    const { company } = ctx;
    const tax = input.changed(company.tax, change);
    const until = addMonths(monthOf(todayInAruba(Date.now())), -1);
    const past = company.taxHistory;
    // Changing twice in the same month keeps what applied before the first change.
    const taxHistory =
      from === "always"
        ? []
        : past.at(-1)?.until === until
          ? past
          : [...past, { ...company.tax, until }];
    await ctx.db.patch("companies", company._id, { tax, taxHistory });
    return null;
  },
});

/** Deletes a logo file unless an issued document still shows it. */
async function releaseLogo(ctx: MutationCtx, storageId: Id<"_storage">) {
  const used = await ctx.db
    .query("invoices")
    .withIndex("by_logo", (q) => q.eq("logo.storageId", storageId))
    .first();
  if (!used) await ctx.storage.delete(storageId);
}

/** Of the logo that was there when the person chose another one. */
const vLogoId = v.union(v.string(), v.null());
const vBrandingChange = { before: vBranding, after: vBranding };

/** The logo and the rest of the look are saved together, or none of it is. */
async function saveDesign(
  ctx: MutationCtx,
  company: Doc<"companies">,
  change: Change<Branding>,
  /** `next` is null to take it away. Absent leaves the one that there is. */
  logo?: { before: string | null; next: Infer<typeof vLogo> | null },
) {
  const branding = input.branding(input.changed(company.branding, change));
  await ctx.db.patch("companies", company._id, { branding });
  if (!logo) return;
  if ((company.logo?.storageId ?? null) !== logo.before) fail("changedElsewhere", "logo");
  await ctx.db.patch("companies", company._id, { logo: logo.next ?? undefined });
  if (company.logo) await releaseLogo(ctx, company.logo.storageId);
}

export const updateDesign = companyMutation({
  args: {
    ...vBrandingChange,
    /** Of the logo to take away. */
    removedLogo: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, { removedLogo, ...change }) => {
    const logo = removedLogo === undefined ? undefined : { before: removedLogo, next: null };
    await saveDesign(ctx, ctx.company, change, logo);
    return null;
  },
});

/**
 * The same with a new logo. Its bytes come through the action, so nothing is stored
 * before it is checked.
 */
export const updateDesignWithLogo = action({
  args: { ...vBrandingChange, bytes: v.bytes(), replacedLogo: vLogoId },
  returns: v.null(),
  handler: async (ctx, { bytes, ...change }) => {
    const companyId = await ctx.runMutation(internal.companies.allowLogoUpload, {});
    const image = bytes.byteLength <= MAX_LOGO_BYTES ? readImage(new Uint8Array(bytes)) : null;
    if (!image) fail("invalidImage");
    const storageId = await ctx.storage.store(new Blob([bytes], { type: image.type }));
    const { width, height } = image;
    try {
      await ctx.runMutation(internal.companies.applyDesign, {
        ...change,
        companyId,
        logo: { storageId, width, height },
      });
    } catch (error) {
      await ctx.storage.delete(storageId);
      throw error;
    }
    return null;
  },
});

/** Runs as the caller of the action, so it is where the caller is checked. */
export const allowLogoUpload = internalMutation({
  args: {},
  returns: v.id("companies"),
  handler: async (ctx) => {
    const company = (await companyOf(ctx, await requireUser(ctx))) ?? fail("noCompany");
    await limit(ctx, "uploadLogo", company._id);
    return company._id;
  },
});

export const applyDesign = internalMutation({
  args: {
    ...vBrandingChange,
    companyId: v.id("companies"),
    replacedLogo: vLogoId,
    logo: vLogo,
  },
  returns: v.null(),
  handler: async (ctx, { companyId, replacedLogo, logo, ...change }) => {
    const company = (await ctx.db.get("companies", companyId)) ?? fail("noCompany");
    await saveDesign(ctx, company, change, { before: replacedLogo, next: logo });
    return null;
  },
});
