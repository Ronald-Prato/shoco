import { registerGoogleOauth } from "@convex-dev/auth/components/google/test";
import { registerCore, sessionIdentity } from "@convex-dev/auth/test";
import { register as registerAggregate } from "@convex-dev/aggregate/test";
import { register as registerRateLimiter } from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import type { FunctionArgs } from "convex/server";
import { PDFDocument } from "pdf-lib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { documentFacts } from "../shared/invoice/facts";
import { type Branding, DEFAULT_BRANDING, type Reviewed } from "../shared/invoice/model";
import { formatNumber } from "../shared/invoice/totals";
import { TERMS_VERSION } from "../shared/legal";
import { api, components, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import schema from "./schema";

const modules = import.meta.glob(["./**/*.ts", "!./**/*.test.ts"]);
const NOW = Date.UTC(2026, 11, 20, 15);
const ISSUER = {
  legalName: "Cunucu Studio VBA",
  address: "Oranjestad",
  persoonsnummer: "12345678",
};
const CLIENT = { name: "Playa Kitchen NV", address: "Noord" };

let nextKey = 0;
const key = () => `test-key-${String(++nextKey).padStart(12, "0")}`;

function backend() {
  const t = convexTest({ schema, modules });
  registerCore(t);
  registerGoogleOauth(t);
  registerRateLimiter(t);
  registerAggregate(t);
  return t;
}
type Backend = ReturnType<typeof backend>;

/** Opens a session for a new user the way a sign-in method does, without a password or Google. */
async function signIn(t: Backend) {
  const userId = await t.mutation(internal.users.createForTests, {
    method: { name: "usernamePassword", profile: {} },
  });
  const tokens = await t.run(
    async (ctx) =>
      await ctx.runMutation(components.auth.public._internal_dangerous_signIn, {
        userId,
        claims: { method: "usernamePassword", profile: {} },
        componentPath: "authPassword",
        accessTokenTtlSeconds: 60,
        refreshInactivityTimeoutSeconds: 3600,
        sessionMaxLifetimeSeconds: 3600,
      }),
  );
  return t.withIdentity(sessionIdentity(tokens));
}

async function business(t: Backend) {
  const user = await signIn(t);
  await user.mutation(api.users.acceptTerms, { version: TERMS_VERSION });
  await user.mutation(api.companies.create, { issuer: ISSUER });
  const clientId = await user.mutation(api.clients.create, {
    client: CLIENT,
  });
  return { user, clientId };
}
type User = Awaited<ReturnType<typeof business>>["user"];

function draft(clientId: Id<"clients">, overrides: Record<string, unknown> = {}) {
  return {
    clientId,
    issueDate: "2026-12-01",
    supplyDate: "2026-12-01",
    dueDate: "2026-12-10",
    currency: "AWG" as const,
    language: "en" as const,
    lines: [
      {
        description: "Work",
        quantityMilli: 1000,
        unitPriceCents: 60_000,
        taxCategory: "taxable" as const,
      },
      {
        description: "Export",
        quantityMilli: 1000,
        unitPriceCents: 40_000,
        taxCategory: "exempt" as const,
      },
    ],
    discountBps: 0,
    ...overrides,
  };
}

/** The invoicing settings, as their form has them. */
async function numbering(user: User) {
  const { invoicing, nextInvoice } = await user.query(api.companies.get, {});
  return { ...invoicing, nextInvoice };
}

async function setTax(
  user: User,
  change: Partial<Doc<"companies">["tax"]>,
  from: "now" | "always",
) {
  const { tax: before } = await user.query(api.companies.get, {});
  await user.mutation(api.companies.updateTax, { before, after: { ...before, ...change }, from });
}

/** Issues what is on screen: the details of now, unless `reviewed` says others. */
async function send(
  user: User,
  args: Omit<FunctionArgs<typeof api.invoices.issue>, "reviewed">,
  reviewed: Partial<Reviewed> = {},
) {
  const company = await user.query(api.companies.get, {});
  const { invoicing, issuer, branding } = company;
  const { creditOf, clientId } = args.draft;
  const credited = creditOf && (await user.query(api.invoices.credited, { id: creditOf }));
  const found =
    credited?.client ?? (clientId && (await user.query(api.clients.get, { id: clientId })));
  const { name = "", address = "", email, phone, taxId } = found || {};
  return await user.mutation(api.invoices.issue, {
    ...args,
    reviewed: {
      number: creditOf
        ? formatNumber(invoicing.creditPrefix, company.nextCredit)
        : formatNumber(invoicing.prefix, company.nextInvoice),
      issuer,
      branding,
      footer: invoicing.footer,
      logoId: company.logoId,
      client: { name, address, email, phone, taxId },
      ...reviewed,
    },
  });
}

/** What the dialog that replaces an invoice shows now. */
async function reviewedReplacement(user: User) {
  const { invoicing, issuer, branding, logoId, ...next } = await user.query(api.companies.get, {});
  const logo: string | null = logoId;
  return {
    creditNumber: formatNumber(invoicing.creditPrefix, next.nextCredit),
    number: formatNumber(invoicing.prefix, next.nextInvoice),
    issuer,
    branding,
    logoId: logo,
    footer: invoicing.footer,
  };
}

const issue = (user: User, clientId: Id<"clients">, overrides = {}) =>
  send(user, { key: key(), base: null, draft: draft(clientId, overrides) });

const pay = (user: User, invoiceId: Id<"invoices">, amountCents: number, overrides = {}) =>
  user.mutation(api.payments.record, {
    invoiceId,
    requestId: key(),
    kind: "payment",
    amountCents,
    date: "2026-12-05",
    method: "bank",
    ...overrides,
  });

const TOKEN = "a".repeat(32);
const FIRST_PAGE = { numItems: 50, cursor: null };
const paymentsOf = async (user: User, invoiceId: Id<"invoices">) =>
  (await user.query(api.payments.listByInvoice, { invoiceId, paginationOpts: FIRST_PAGE })).page;

/** Issues a credit note with the lines of an invoice that `pick` keeps. */
async function credit(
  user: User,
  id: Id<"invoices">,
  pick: (index: number) => boolean,
  overrides = {},
) {
  const creditKey = key();
  await user.mutation(api.invoices.startCredit, { id, key: creditKey });
  const { input, version } = (await user.query(api.invoices.draft, { key: creditKey }))!;
  const lines = input.lines.filter((_, index) => pick(index));
  const draft = { ...input, lines, creditReason: "Not delivered", ...overrides };
  return await send(user, { key: creditKey, base: version, draft });
}

/** What the tax report says, after checking that its entries add up to it. */
async function reported(user: User, month = "2026-12") {
  const report = await user.query(api.reports.month, { month });
  const args = { month, paginationOpts: FIRST_PAGE };
  const page = [
    ...(await user.query(api.payments.listByMonth, args)).page,
    ...(await user.query(api.invoices.listByMonth, args)).page,
  ];
  const sum = (key: "awgCents" | "awgTaxableCents") =>
    page.reduce((total, entry) => total + entry[key], 0);
  expect([sum("awgCents"), sum("awgTaxableCents")]).toEqual([
    report.turnoverCents,
    report.taxableCents,
  ]);
  return { turnover: report.turnoverCents, taxable: report.taxableCents };
}

const overview = (user: User) => user.query(api.reports.overview, { today: "2026-12-20" });
const december = (user: User) => user.query(api.reports.month, { month: "2026-12" });

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  vi.stubEnv("TEST_SIGN_IN", "enabled");
  vi.stubEnv("CONVEX_CLOUD_URL", "https://test.convex.cloud");
  vi.stubEnv("CONVEX_SITE_URL", "https://test.convex.site");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("access", () => {
  it("refuses password sign-ups outside test backends", async () => {
    vi.stubEnv("TEST_SIGN_IN", "");
    await expect(signIn(backend())).rejects.toThrow("testSignInDisabled");
  });

  it("needs a session and accepted terms", async () => {
    const t = backend();
    expect(await t.query(api.users.me, {})).toBeNull();
    await expect(t.query(api.companies.get, {})).rejects.toThrow("signedOut");
    const user = await signIn(t);
    await expect(user.mutation(api.companies.create, { issuer: ISSUER })).rejects.toThrow(
      "termsRequired",
    );
    expect(await user.query(api.users.me, {})).toMatchObject({
      hasCompany: false,
      termsAccepted: false,
    });
  });

  it("starts the documents in the language of who signs up", async () => {
    const t = backend();
    const { user } = await business(t);
    expect((await user.query(api.companies.get, {})).invoicing.language).toBe("en");
    const other = await signIn(t);
    await other.mutation(api.users.acceptTerms, { version: TERMS_VERSION });
    await other.mutation(api.companies.create, { issuer: ISSUER, language: "pap" });
    expect((await other.query(api.companies.get, {})).invoicing.language).toBe("pap");
  });

  it("keeps companies apart", async () => {
    const t = backend();
    const alice = await business(t);
    const eve = await business(t);
    const { id } = await issue(alice.user, alice.clientId);

    expect(await eve.user.query(api.invoices.get, { id })).toBeNull();
    expect(await eve.user.query(api.clients.get, { id: alice.clientId })).toBeNull();
    await expect(issue(eve.user, alice.clientId)).rejects.toThrow("notFound");
    await expect(pay(eve.user, id, 100)).rejects.toThrow("notFound");
    await expect(eve.user.mutation(api.invoices.share, { id, token: TOKEN })).rejects.toThrow(
      "notFound",
    );
    const list = await eve.user.query(api.invoices.list, {
      search: "",
      paginationOpts: { numItems: 10, cursor: null },
    });
    expect(list.page).toEqual([]);
  });
});

describe("issuing", () => {
  it("numbers documents consecutively, also when requests race", async () => {
    const { user, clientId } = await business(backend());
    const attempts = [1, 2, 3].map(() => ({ key: key(), base: null, draft: draft(clientId) }));
    // All three were told the same number: only one gets it, and the others look again.
    const results = await Promise.allSettled(attempts.map((args) => send(user, args)));
    expect(results.map(({ status }) => status).sort()).toEqual([
      "fulfilled",
      "rejected",
      "rejected",
    ]);
    const numbers: string[] = [];
    for (const args of attempts) numbers.push((await send(user, args)).number);
    expect(numbers.sort()).toEqual(["INV-00001", "INV-00002", "INV-00003"]);
  });

  it("returns the same document when a request is retried", async () => {
    const { user, clientId } = await business(backend());
    const args = { key: key(), base: null, draft: draft(clientId) };
    const first = await send(user, args);
    expect(await send(user, args)).toEqual(first);
    expect((await user.query(api.companies.get, {})).nextInvoice).toBe(2);
    expect((await overview(user)).outstandingCents).toBe(100_000);
  });

  it("does not spend a number on an incomplete document", async () => {
    const { user, clientId } = await business(backend());
    await expect(issue(user, clientId, { supplyDate: "" })).rejects.toThrow("supplyDate");
    await expect(issue(user, clientId, { prepaidDate: "2026-12-02" })).rejects.toThrow(
      "prepaidAfterIssue",
    );
    await expect(issue(user, clientId, { issueDate: "2026-12-21" })).rejects.toThrow(
      "futureIssueDate",
    );
    expect((await issue(user, clientId)).number).toBe("INV-00001");
  });

  it("freezes what was printed", async () => {
    const { user, clientId } = await business(backend());
    const { id } = await issue(user, clientId);
    await user.mutation(api.companies.updateIssuer, {
      before: ISSUER,
      after: { ...ISSUER, legalName: "New name" },
    });
    await user.mutation(api.clients.update, {
      id: clientId,
      before: CLIENT,
      after: { name: "Other", address: "Other" },
    });
    const invoice = await user.query(api.invoices.get, { id });
    expect(invoice?.document.issuer.legalName).toBe("Cunucu Studio VBA");
    expect(invoice?.document.client.name).toBe("Playa Kitchen NV");
  });

  it("only issues what the person saw when they confirmed it", async () => {
    const { user, clientId } = await business(backend());
    const args = { key: key(), base: null, draft: draft(clientId) };
    for (const seen of [
      { client: { ...CLIENT, name: "Other business NV" } },
      { client: { ...CLIENT, taxId: "123" } },
      { issuer: { ...ISSUER, address: "Noord" } },
      { number: "INV-00002" },
      { footer: "Thanks" },
      { branding: { ...DEFAULT_BRANDING, accent: "#1F5FBF" } },
      { logoId: "another" },
    ]) {
      await expect(send(user, args, seen)).rejects.toThrow("detailsChanged");
    }
    expect((await user.query(api.companies.get, {})).nextInvoice).toBe(1);
    // An empty text says the same as an absent one.
    const same = { client: { taxId: "", ...CLIENT, name: `${CLIENT.name} ` } };
    expect((await send(user, args, same)).number).toBe("INV-00001");
  });

  it("never overwrites changes made in another window", async () => {
    const { user, clientId } = await business(backend());
    const args = { key: key(), draft: draft(clientId) };
    const save = (base: string | null, notes: string) =>
      user.mutation(api.invoices.saveDraft, { ...args, base, draft: { ...args.draft, notes } });
    const first = await save(null, "one");
    const second = await save(first, "two");
    await expect(save(first, "from another window")).rejects.toThrow("draftChanged");
    await expect(save(null, "from another window")).rejects.toThrow("draftChanged");
    const remove = (base: string) =>
      user.mutation(api.invoices.deleteDraft, { key: args.key, base });
    await expect(remove(first)).rejects.toThrow("draftChanged");
    await expect(send(user, { ...args, base: first })).rejects.toThrow("draftChanged");
    const saved = await user.query(api.invoices.draft, { key: args.key });
    expect(saved).toMatchObject({ version: second, input: { notes: "two" } });
    await remove(second);
    await expect(save(second, "three")).rejects.toThrow("draftChanged");

    // Kept from another window: what was asked about the deleted one does not reach it.
    await save(null, "kept");
    await expect(remove(first)).rejects.toThrow("draftChanged");
    await expect(save(first, "late")).rejects.toThrow("draftChanged");
    await expect(send(user, { ...args, base: first })).rejects.toThrow("draftChanged");
  });

  it("changes only the settings that were edited, however late they arrive", async () => {
    const { user } = await business(backend());
    const settings = () => numbering(user);
    const update = (before: Settings, change: Partial<Settings>) =>
      user.mutation(api.companies.updateInvoicing, { before, after: { ...before, ...change } });
    type Settings = Awaited<ReturnType<typeof settings>>;

    const seen = await settings();
    await update(seen, { paymentInstructions: "Account 999" });
    // Typed before that, on a window that was offline.
    await update(seen, { footer: "Danki" });
    expect(await settings()).toMatchObject({ paymentInstructions: "Account 999", footer: "Danki" });
    await expect(update(seen, { paymentInstructions: "Account 111" })).rejects.toThrow(
      "changedElsewhere",
    );
    // An empty text removes it.
    await update(await settings(), { footer: "" });
    expect((await settings()).footer).toBeUndefined();
  });

  it("finds a document by its number, and nothing else", async () => {
    const { user, clientId } = await business(backend());
    for (let count = 0; count < 3; count++) await issue(user, clientId);
    const find = async (search: string, filter = {}) => {
      const args = { search, ...filter, paginationOpts: FIRST_PAGE };
      return (await user.query(api.invoices.list, args)).page.map(({ number }) => number);
    };
    expect(await find("INV-00002")).toEqual(["INV-00002"]);
    expect(await find("inv-00002")).toEqual(["INV-00002"]);
    expect(await find("INV-0000")).toEqual(["INV-00001", "INV-00002", "INV-00003"]);
    expect(await find("INV-99999")).toEqual([]);
    expect(await find("INV-00002", { status: "paid" })).toEqual([]);
    expect(await find("Playa")).toHaveLength(3);

    // Also with the prefixes that were used before.
    const before = await numbering(user);
    const after = { ...before, prefix: "Zon-" };
    await user.mutation(api.companies.updateInvoicing, { before, after });
    await issue(user, clientId);
    expect(await find("zon-00004")).toEqual(["Zon-00004"]);
    expect(await find("inv-00002")).toEqual(["INV-00002"]);
    expect(await find("INV-99999")).toEqual([]);
  });

  it("finds a draft by the new name of its client", async () => {
    const t = backend();
    const { user, clientId } = await business(t);
    await issue(user, clientId);
    await user.mutation(api.invoices.saveDraft, {
      key: key(),
      base: null,
      draft: draft(clientId, { reference: "PO-77" }),
    });
    await user.mutation(api.clients.update, {
      id: clientId,
      before: CLIENT,
      after: { ...CLIENT, name: "Renamed NV" },
    });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const find = async (search: string) => {
      const args = { search, paginationOpts: FIRST_PAGE };
      return (await user.query(api.invoices.list, args)).page.map(({ status }) => status);
    };
    expect(await find("Renamed")).toEqual(["draft"]);
    expect(await find("PO-77")).toEqual(["draft"]);
    // What was issued keeps the name that it prints.
    expect(await find("Playa")).toEqual(["open"]);
  });

  it("never keeps details that no document could print", async () => {
    const { user, clientId } = await business(backend());
    const before = await numbering(user);
    const after = { ...before, footer: "Danki 🦉" };
    await expect(user.mutation(api.companies.updateInvoicing, { before, after })).rejects.toThrow(
      "footer",
    );
    const { issuer } = await user.query(api.companies.get, {});
    await expect(
      user.mutation(api.companies.updateIssuer, {
        before: issuer,
        after: { ...issuer, tradeName: "Shoco 🦉" },
      }),
    ).rejects.toThrow("tradeName");
    await expect(
      user.mutation(api.clients.update, {
        id: clientId,
        before: CLIENT,
        after: { ...CLIENT, address: "Noord 🌴" },
      }),
    ).rejects.toThrow("address");
  });

  it("refuses a persoonsnummer and an email that cannot be right", async () => {
    const { user } = await business(backend());
    const { issuer: before } = await user.query(api.companies.get, {});
    const update = (change: object) =>
      user.mutation(api.companies.updateIssuer, { before, after: { ...before, ...change } });
    for (const persoonsnummer of ["123", "123456789", "1234567a"]) {
      await expect(update({ persoonsnummer })).rejects.toThrow("persoonsnummer");
    }
    await expect(update({ email: "accounts@-example.com" })).rejects.toThrow("email");
    await update({ persoonsnummer: " 1234567 ", email: "accounts@example.com" });
  });

  it("asks for a description that prints something and for a price", async () => {
    const { user, clientId } = await business(backend());
    const [work] = draft(clientId).lines;
    await expect(
      issue(user, clientId, { lines: [{ ...work!, description: "\u200b" }] }),
    ).rejects.toThrow("lineDescription");
    const unpriced = { ...work!, unitPriceCents: 0, unpriced: true };
    await expect(issue(user, clientId, { lines: [work!, unpriced] })).rejects.toThrow("linePrice");
    // Free on purpose.
    await issue(user, clientId, { lines: [work!, { ...work!, unitPriceCents: 0 }] });
  });

  it("refuses text that the PDF cannot print", async () => {
    const { user, clientId } = await business(backend());
    await expect(issue(user, clientId, { notes: "Danki 🦉" })).rejects.toThrow("unprintable");
    expect((await issue(user, clientId, { notes: "Danki, señor Łukasz" })).number).toBe(
      "INV-00001",
    );
  });

  it("refuses prefixes that could look like another one", async () => {
    const { user } = await business(backend());
    const before = await numbering(user);
    for (const change of [
      { prefix: "D🌸-" },
      { creditPrefix: "INV-\u200b" },
      { creditPrefix: "INV\u2010" },
      { creditPrefix: "INV  A" },
      { creditPrefix: "inv-" },
      { creditPrefix: " " },
    ]) {
      await expect(
        user.mutation(api.companies.updateInvoicing, { before, after: { ...before, ...change } }),
      ).rejects.toThrow("invalidInput");
    }
  });

  it("does not let issued documents be edited or deleted", async () => {
    const { user, clientId } = await business(backend());
    const args = { key: key(), base: null, draft: draft(clientId) };
    await send(user, args);
    await expect(user.mutation(api.invoices.saveDraft, args)).rejects.toThrow("notDraft");
    await expect(
      user.mutation(api.invoices.deleteDraft, { key: args.key, base: null }),
    ).rejects.toThrow("notDraft");
  });

  it("locks the next number after the first invoice", async () => {
    const { user, clientId } = await business(backend());
    const setNext = async (nextInvoice: number) => {
      const before = await numbering(user);
      const after = { ...before, nextInvoice };
      await user.mutation(api.companies.updateInvoicing, { before, after });
    };
    await setNext(120);
    expect((await issue(user, clientId)).number).toBe("INV-00120");
    await expect(setNext(200)).rejects.toThrow("nextInvoice");
  });

  it("archives the PDF", async () => {
    const t = backend();
    const { user, clientId } = await business(t);
    const { id } = await issue(user, clientId);
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const bytes = await t.run(async (ctx) => {
      const invoice = await ctx.db.get("invoices", id);
      const file = await ctx.storage.get(invoice!.pdfId!);
      return await file!.arrayBuffer();
    });
    expect((await PDFDocument.load(bytes)).getTitle()).toBe("Invoice INV-00001");
  });

  it("gives what was issued in some days for its PDFs, without drafts", async () => {
    const t = backend();
    const { user, clientId } = await business(t);
    const other = await business(t);
    await issue(user, clientId);
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    await user.mutation(api.invoices.saveDraft, { key: key(), base: null, draft: draft(clientId) });
    const read = async (from: string, to: string, by = user) =>
      (await by.query(api.invoices.documents, { from, to, paginationOpts: FIRST_PAGE })).page;
    const page = await read("2026-12-01", "2026-12-01");
    expect(page).toMatchObject([{ document: { number: "INV-00001", client: CLIENT }, logo: null }]);
    expect(page[0]!.pdfUrl).toBeTruthy();
    expect(await read("2026-12-02", "2026-12-31")).toEqual([]);
    expect(await read("2026-11-01", "2026-11-30")).toEqual([]);
    expect(await read("2026-12-01", "2026-12-01", other.user)).toEqual([]);
    await expect(read("2026-12-02", "2026-12-01")).rejects.toThrow("invalidInput");
  });
});

describe("payments", () => {
  it("reports on the cash basis and keeps the balance", async () => {
    const { user, clientId } = await business(backend());
    const { id } = await issue(user, clientId);
    expect(await overview(user)).toMatchObject({
      outstandingCents: 100_000,
      overdueCount: 1,
      overdueCents: 100_000,
    });

    await pay(user, id, 33_333);
    expect(await december(user)).toMatchObject({ turnoverCents: 33_333, taxableCents: 20_000 });
    await pay(user, id, 66_667);
    expect(await december(user)).toMatchObject({
      turnoverCents: 100_000,
      taxableCents: 60_000,
      tax: { bbo: 1_500, bavp: 900, bazv: 1_800, total: 4_200 },
      deadline: "2027-01-15",
    });
    expect(await overview(user)).toMatchObject({
      outstandingCents: 0,
      openCount: 0,
      overdueCount: 0,
    });
    expect(await user.query(api.invoices.get, { id })).toMatchObject({
      status: "paid",
      balanceCents: 0,
    });
  });

  it("records a retried payment once and refuses to overpay", async () => {
    const { user, clientId } = await business(backend());
    const { id } = await issue(user, clientId);
    const requestId = key();
    await pay(user, id, 40_000, { requestId });
    await pay(user, id, 40_000, { requestId });
    expect(await user.query(api.invoices.get, { id })).toMatchObject({ paidCents: 40_000 });
    await expect(pay(user, id, 60_001)).rejects.toThrow("paymentTooLarge");
    await expect(pay(user, id, 1, { date: "2026-12-21" })).rejects.toThrow("date");
  });

  it("never returns more than was paid until that day", async () => {
    const { user, clientId } = await business(backend());
    const { id } = await issue(user, clientId);
    const refund = (date: string) => pay(user, id, 40_000, { kind: "refund", date });
    // An advance, before the invoice existed.
    await pay(user, id, 20_000, { date: "2026-11-20" });
    await pay(user, id, 80_000, { date: "2026-12-05" });
    await credit(user, id, (index) => index === 1);
    await expect(refund("2026-11-19")).rejects.toThrow("refundTooEarly");
    await expect(refund("2026-12-04")).rejects.toThrow("refundTooEarly");
    await refund("2026-12-05");
    const payment = (await paymentsOf(user, id)).find((entry) => entry.amountCents === 80_000);
    await expect(user.mutation(api.payments.remove, { id: payment!._id })).rejects.toThrow(
      "refundedPayment",
    );
  });

  it("undoes a payment completely", async () => {
    const { user, clientId } = await business(backend());
    const { id } = await issue(user, clientId);
    await pay(user, id, 100_000);
    const [payment] = await paymentsOf(user, id);
    await user.mutation(api.payments.remove, { id: payment!._id });
    expect(await december(user)).toMatchObject({ turnoverCents: 0, taxableCents: 0 });
    expect(await overview(user)).toMatchObject({ outstandingCents: 100_000, openCount: 1 });
  });

  it("reports dollars at the official rate, whatever the prices were converted at", async () => {
    const { user, clientId } = await business(backend());
    const before = await numbering(user);
    const after = { ...before, usdRate: 18_000 };
    await user.mutation(api.companies.updateInvoicing, { before, after });
    const { id } = await issue(user, clientId, { currency: "USD" });
    expect((await overview(user)).outstandingCents).toBe(179_000);
    await pay(user, id, 100_000);
    expect((await december(user)).turnoverCents).toBe(179_000);
  });
});

describe("the taxable part of what was collected", () => {
  // Line 0 is 600 taxable and line 1 is 400 exempt.
  it("follows the lines that are left after a credit note", async () => {
    const { user, clientId } = await business(backend());
    const { id } = await issue(user, clientId);
    await credit(user, id, (index) => index === 1);
    await pay(user, id, 60_000);
    expect(await reported(user)).toEqual({ turnover: 60_000, taxable: 60_000 });
  });

  it("is corrected when the credit note comes after a part payment", async () => {
    const { user, clientId } = await business(backend());
    const { id } = await issue(user, clientId);
    await pay(user, id, 30_000);
    expect(await reported(user)).toEqual({ turnover: 30_000, taxable: 18_000 });
    await credit(user, id, (index) => index === 1);
    expect(await reported(user)).toEqual({ turnover: 30_000, taxable: 30_000 });
    expect(await paymentsOf(user, id)).toHaveLength(1);
    await pay(user, id, 30_000);
    expect(await reported(user)).toEqual({ turnover: 60_000, taxable: 60_000 });
  });

  it("goes down by what is refunded, not in proportion", async () => {
    const { user, clientId } = await business(backend());
    const { id } = await issue(user, clientId);
    await pay(user, id, 100_000);
    await credit(user, id, (index) => index === 1);
    expect(await reported(user)).toEqual({ turnover: 100_000, taxable: 60_000 });
    await pay(user, id, 40_000, { kind: "refund" });
    expect(await reported(user)).toEqual({ turnover: 60_000, taxable: 60_000 });
  });

  it("stays right when payments are removed in any order", async () => {
    const { user, clientId } = await business(backend());
    const { id } = await issue(user, clientId);
    for (const amount of [3_333, 3_333, 33_331]) await pay(user, id, amount);
    await credit(user, id, (index) => index === 1);
    const payments = await paymentsOf(user, id);
    await user.mutation(api.payments.remove, { id: payments[2]!._id });
    expect(await reported(user)).toEqual({ turnover: 36_664, taxable: 36_664 });
    await user.mutation(api.payments.remove, { id: payments[0]!._id });
    await user.mutation(api.payments.remove, { id: payments[1]!._id });
    expect(await reported(user)).toEqual({ turnover: 0, taxable: 0 });
  });

  it("does not let a credit note turn exempt sales into taxable ones", async () => {
    const { user, clientId } = await business(backend());
    const { id } = await issue(user, clientId);
    const creditKey = key();
    await user.mutation(api.invoices.startCredit, { id, key: creditKey });
    const { input, version } = (await user.query(api.invoices.draft, { key: creditKey }))!;
    const lines = input.lines.map((line) => ({ ...line, taxCategory: "taxable" as const }));
    await expect(
      send(user, {
        key: creditKey,
        base: version,
        draft: { ...input, lines, creditReason: "x" },
      }),
    ).rejects.toThrow("creditCategory");
  });

  it("comes back when the small business exemption ends", async () => {
    const { user, clientId } = await business(backend());
    const setRegime = (regime: "small" | "standard", from: "now" | "always") =>
      setTax(user, { regime, basis: "cash" }, from);
    await setRegime("small", "always");
    const { id } = await issue(user, clientId, { issueDate: "2026-11-02" });
    await pay(user, id, 50_000, { date: "2026-11-05" });
    await pay(user, id, 50_000);
    expect((await december(user)).tax?.total).toBe(0);

    // From this month on: November stays exempt.
    await setRegime("standard", "now");
    await setRegime("standard", "now");
    expect(await december(user)).toMatchObject({ taxableCents: 30_000, tax: { total: 2_100 } });
    const november = () => user.query(api.reports.month, { month: "2026-11" });
    expect(await november()).toMatchObject({ regime: "small", tax: { total: 0 } });
    // For every month: it was never exempt.
    await setRegime("standard", "always");
    expect((await november()).tax?.total).toBe(2_100);
  });
});

describe("a sale and its months", () => {
  const NOVEMBER = { issueDate: "2026-11-02", supplyDate: "2026-11-02", dueDate: "2026-11-30" };
  const period = async (user: User) => [
    await reported(user, "2026-11"),
    await reported(user, "2026-12"),
  ];

  it("reports the same whatever the order in which things were typed", async () => {
    // Paid in two parts, the exempt line credited in between, and the excess refunded.
    const steps = [
      (user: User, id: Id<"invoices">) => pay(user, id, 45_000, { date: "2026-11-10" }),
      (user: User, id: Id<"invoices">) =>
        credit(user, id, (index) => index === 1, { issueDate: "2026-12-03" }),
      (user: User, id: Id<"invoices">) => pay(user, id, 10_000, { date: "2026-12-04" }),
    ];
    const orders = [
      [0, 1, 2],
      [0, 2, 1],
      [1, 0, 2],
      [1, 2, 0],
      [2, 0, 1],
      [2, 1, 0],
    ];
    for (const order of orders) {
      const { user, clientId } = await business(backend());
      const { id } = await issue(user, clientId, NOVEMBER);
      for (const step of order) await steps[step]!(user, id);
      expect(await period(user)).toEqual([
        { turnover: 45_000, taxable: 27_000 },
        // 550 of the 600 that are left were collected, all taxable.
        { turnover: 10_000, taxable: 28_000 },
      ]);
    }
  });

  it("counts once when the basis changes, before or after being paid", async () => {
    const setBasis = (user: User, basis: "cash" | "invoice", from: "now" | "always") =>
      setTax(user, { regime: "standard", basis }, from);
    const sold = { turnover: 100_000, taxable: 60_000 };
    const nothing = { turnover: 0, taxable: 0 };

    const cash = await business(backend());
    const unpaid = await issue(cash.user, cash.clientId, NOVEMBER);
    await setBasis(cash.user, "invoice", "now");
    await pay(cash.user, unpaid.id, 100_000);
    expect(await period(cash.user)).toEqual([nothing, sold]);
    expect(await december(cash.user)).toMatchObject({ basis: "invoice", otherBasis: true });
    // A new sale counts when it is invoiced, not again when it is paid.
    const { id } = await issue(cash.user, cash.clientId);
    await pay(cash.user, id, 100_000);
    expect(await period(cash.user)).toEqual([nothing, { turnover: 200_000, taxable: 120_000 }]);

    const invoice = await business(backend());
    await setBasis(invoice.user, "invoice", "always");
    const counted = await issue(invoice.user, invoice.clientId, NOVEMBER);
    await setBasis(invoice.user, "cash", "now");
    await pay(invoice.user, counted.id, 60_000);
    expect(await period(invoice.user)).toEqual([sold, nothing]);
    // Its credit note follows the invoice, whatever the basis is by then.
    await credit(invoice.user, counted.id, (index) => index === 1);
    expect(await period(invoice.user)).toEqual([sold, { turnover: -40_000, taxable: 0 }]);
  });
});

describe("limits", () => {
  it("refuses documents above the largest amount", async () => {
    const { user, clientId } = await business(backend());
    const line = { description: "Work", taxCategory: "taxable" as const, unitPriceCents: 6e9 };
    const lines = (quantityMilli: number, count: number) =>
      Array.from({ length: count }, () => ({ ...line, quantityMilli }));
    await expect(issue(user, clientId, { lines: lines(2_000, 1) })).rejects.toThrow(
      "totalTooLarge",
    );
    await expect(issue(user, clientId, { lines: lines(1_000, 2) })).rejects.toThrow(
      "totalTooLarge",
    );
    await expect(issue(user, clientId, { lines: lines(1e9, 1) })).rejects.toThrow("totalTooLarge");
    expect((await issue(user, clientId, { lines: lines(1_000, 1) })).number).toBe("INV-00001");
  });

  it("adds up every overdue invoice, however many there are", async () => {
    const t = backend();
    const { user, clientId } = await business(t);
    for (let minute = 0; minute < 4; minute++) {
      for (let count = 0; count < 55; count++) await issue(user, clientId);
      vi.advanceTimersByTime(60_000);
    }
    await issue(user, clientId, { dueDate: "2026-12-20" });
    await issue(user, clientId, { dueDate: undefined });
    expect(await overview(user)).toMatchObject({
      openCount: 222,
      outstandingCents: 22_200_000,
      overdueCount: 220,
      overdueCents: 22_000_000,
    });
  }, 30_000);

  it("only finds overdue invoices among the overdue ones", async () => {
    const { user, clientId } = await business(backend());
    await issue(user, clientId);
    await issue(user, clientId, { dueDate: "2027-01-24" });
    const found = await user.query(api.invoices.list, {
      search: "Playa",
      status: "open",
      dueBefore: "2026-12-20",
      paginationOpts: FIRST_PAGE,
    });
    expect(found.page.map(({ number }) => number)).toEqual(["INV-00001"]);
  });
});

describe("credit notes", () => {
  it("counts a late invoice in the month that it had to be issued", async () => {
    const { user, clientId } = await business(backend());
    await setTax(user, { basis: "invoice" }, "always");
    const month = async (name: string) => (await reported(user, name)).turnover;
    // On the last day it is still in time.
    await issue(user, clientId, { supplyDate: "2026-10-10", issueDate: "2026-11-15" });
    const { id } = await issue(user, clientId, { supplyDate: "2026-10-10" });
    expect([await month("2026-11"), await month("2026-12")]).toEqual([200_000, 0]);
    // The credit note is not late: it counts when it is issued.
    await credit(user, id, () => true);
    expect([await month("2026-11"), await month("2026-12")]).toEqual([200_000, -100_000]);
  });

  it("leaves a sale in its month when its late invoice is replaced", async () => {
    const { user, clientId } = await business(backend());
    await setTax(user, { basis: "invoice" }, "always");
    const month = async (name: string) => (await reported(user, name)).turnover;
    const { id } = await issue(user, clientId, {
      supplyDate: "2026-09-10",
      issueDate: "2026-11-20",
    });
    await user.mutation(api.invoices.replace, {
      id,
      creditKey: key(),
      invoiceKey: key(),
      payment: {
        requestId: key(),
        amountCents: 100_000,
        date: "2026-11-01",
        method: "bank",
      },
      expected: { paidOn: "2026-11-01", paidCents: 100_000 },
      reviewed: await reviewedReplacement(user),
    });
    expect([await month("2026-10"), await month("2026-11"), await month("2026-12")]).toEqual([
      100_000, 0, 0,
    ]);
  });

  it("corrects an invoice, on the invoice basis and with its own numbering", async () => {
    const { user, clientId } = await business(backend());
    await setTax(user, { basis: "invoice" }, "always");
    const { id } = await issue(user, clientId);
    const creditKey = key();
    await user.mutation(api.invoices.startCredit, { id, key: creditKey });
    const saved = await user.query(api.invoices.draft, { key: creditKey });
    expect(saved).toMatchObject({
      input: { creditOf: id },
    });
    expect(await user.query(api.invoices.credited, { id })).toMatchObject({
      number: "INV-00001",
      creditable: { totalCents: 100_000, taxableCents: 60_000, exemptCents: 40_000 },
    });

    await expect(
      send(user, {
        key: creditKey,
        base: saved!.version,
        draft: saved!.input,
      }),
    ).rejects.toThrow("creditReason");
    const lines = [saved!.input.lines[0]!];
    const credit = await send(user, {
      key: creditKey,
      base: saved!.version,
      draft: { ...saved!.input, lines, creditReason: "Not delivered" },
    });
    expect(credit.number).toBe("CN-00001");
    expect(await december(user)).toMatchObject({ turnoverCents: 40_000, taxableCents: 0 });
    expect(await user.query(api.invoices.get, { id })).toMatchObject({
      status: "open",
      creditedCents: 60_000,
      balanceCents: 40_000,
    });
    const credits = await user.query(api.invoices.listCredits, { id, paginationOpts: FIRST_PAGE });
    expect(credits.page).toMatchObject([{ number: "CN-00001", totalCents: 60_000 }]);
  });

  it("takes off exactly what the invoice added, also in florins", async () => {
    const { user, clientId } = await business(backend());
    await setTax(user, { basis: "invoice" }, "always");
    const part = {
      description: "Part",
      quantityMilli: 1000,
      unitPriceCents: 1002,
      taxCategory: "taxable",
    };
    const usd = { currency: "USD", lines: [part, part] };
    const { id } = await issue(user, clientId, usd);
    expect(await reported(user)).toEqual({ turnover: 3587, taxable: 3587 });
    const notes = [
      await credit(user, id, (index) => index === 0),
      await credit(user, id, (index) => index === 1),
    ];
    expect(await reported(user)).toEqual({ turnover: 0, taxable: 0 });
    // Each one prints the florins that it took off, not a conversion of its own.
    const printed = notes.map(async (note) => {
      const issued = await user.query(api.invoices.get, { id: note.id });
      return documentFacts(issued!.document).remarks[0];
    });
    expect(await Promise.all(printed)).toEqual([
      expect.stringContaining("17.94"),
      expect.stringContaining("17.93"),
    ]);
  });

  it("is made out to the client on the invoice, and never dated before it", async () => {
    const { user, clientId } = await business(backend());
    const { id } = await issue(user, clientId);
    await user.mutation(api.clients.update, {
      id: clientId,
      before: CLIENT,
      after: { name: "Renamed NV", address: "San Nicolas" },
    });
    await expect(credit(user, id, () => true, { issueDate: "2026-11-30" })).rejects.toThrow(
      "creditBeforeInvoice",
    );
    const note = await credit(user, id, () => true);
    const issued = await user.query(api.invoices.get, { id: note.id });
    expect(issued?.document.client).toMatchObject({ name: "Playa Kitchen NV", address: "Noord" });
  });

  it("never turns into an invoice, even if its draft was deleted meanwhile", async () => {
    const { user, clientId } = await business(backend());
    const usd = { currency: "USD" };
    const { id } = await issue(user, clientId, usd);
    const creditKey = key();
    await user.mutation(api.invoices.startCredit, { id, key: creditKey });
    const { input, version } = (await user.query(api.invoices.draft, { key: creditKey }))!;
    const save = (base: string | null, change: object) =>
      user.mutation(api.invoices.saveDraft, {
        key: creditKey,
        base,
        draft: { ...input, creditReason: "Not delivered", ...change },
      });
    await expect(save(version, { creditOf: undefined })).rejects.toThrow("creditOf");
    await user.mutation(api.invoices.deleteDraft, { key: creditKey, base: version });

    // Kept from another window, with details that are not up to the draft.
    const base = await save(null, { clientId: undefined, currency: "AWG" });
    const draft = { ...input, creditReason: "Not delivered" };
    const note = await send(user, { key: creditKey, base, draft });
    expect(note.number).toBe("CN-00001");
    expect(await user.query(api.invoices.get, { id: note.id })).toMatchObject({
      kind: "credit",
      currency: "USD",
      document: { creditOfNumber: "INV-00001", client: { name: "Playa Kitchen NV" } },
    });
    expect(await user.query(api.invoices.get, { id })).toMatchObject({ status: "credited" });
    expect((await overview(user)).outstandingCents).toBe(0);
    // Only an issued invoice of the same company can be corrected.
    await expect(issue(user, clientId, { creditOf: note.id })).rejects.toThrow("notIssued");
  });

  it("replaces an invoice that is wrong about its advance payment, all at once", async () => {
    const { user, clientId } = await business(backend());
    const { id } = await issue(user, clientId, { reference: "PO-7", supplyDate: "2026-11-28" });
    await pay(user, id, 30_000, { date: "2026-11-25", reference: "Deposit" });
    expect(await user.query(api.invoices.get, { id })).toMatchObject({ firstPaidOn: "2026-11-25" });
    const before = await overview(user);
    const keys = { creditKey: key(), invoiceKey: key() };
    const payment = (amountCents: number) => ({
      requestId: key(),
      amountCents,
      date: "2026-11-20",
      method: "cash" as const,
    });
    const reviewed = await reviewedReplacement(user);
    const replace = (amountCents: number, paidCents = 30_000 + amountCents, seen = reviewed) =>
      user.mutation(api.invoices.replace, {
        id,
        ...keys,
        payment: payment(amountCents),
        expected: { paidOn: "2026-11-20", paidCents },
        reviewed: seen,
      });
    // Refused as a whole: nothing of it is left behind.
    await expect(replace(70_001)).rejects.toThrow("paymentTooLarge");
    // The person agreed to something else than what would happen now.
    await expect(replace(20_000, 20_000)).rejects.toThrow("paymentsChanged");
    for (const other of [
      { number: "NEW-00002" },
      { creditNumber: "CN-00009" },
      { issuer: { ...ISSUER, legalName: "Replacement Seller NV" } },
      { logoId: "another" },
    ]) {
      await expect(replace(20_000, 50_000, { ...reviewed, ...other })).rejects.toThrow(
        "detailsChanged",
      );
    }
    expect(await user.query(api.invoices.get, { id })).toMatchObject({
      status: "open",
      creditedCents: 0,
    });
    const made = await replace(20_000);
    expect(made.number).toBe("INV-00002");
    expect(await replace(20_000)).toEqual(made);

    expect(await user.query(api.invoices.get, { id })).toMatchObject({
      status: "credited",
      balanceCents: 0,
      paidCents: 0,
      firstPaidOn: null,
      replacedBy: { invoiceId: made.id, number: "INV-00002" },
    });
    expect(await user.query(api.invoices.get, { id: made.id })).toMatchObject({
      status: "open",
      paidCents: 50_000,
      balanceCents: 50_000,
      firstPaidOn: "2026-11-20",
      document: {
        issueDate: "2026-12-20",
        supplyDate: "2026-11-28",
        dueDate: "2026-12-20",
        prepaidDate: "2026-11-20",
        reference: "PO-7",
        client: CLIENT,
      },
    });
    expect(await paymentsOf(user, made.id)).toMatchObject([
      { date: "2026-11-25", amountCents: 30_000, reference: "Deposit" },
      { date: "2026-11-20", amountCents: 20_000, method: "cash" },
    ]);
    const { page: credits } = await user.query(api.invoices.listCredits, {
      id,
      paginationOpts: FIRST_PAGE,
    });
    expect(credits).toMatchObject([{ number: "CN-00001", totalCents: 100_000 }]);
    // The client owes what is left, once, and what was collected is where it was.
    expect(before.outstandingCents).toBe(70_000);
    expect(await overview(user)).toMatchObject({ outstandingCents: 50_000, openCount: 1 });
    const november = await user.query(api.reports.month, { month: "2026-11" });
    expect(november).toMatchObject({ collectedCents: 50_000, taxableCents: 30_000 });
    // Nothing is wrong with it any more, and nothing is left of the first one.
    for (const again of [id, made.id]) {
      const expected = { paidOn: "2026-11-20", paidCents: 50_000 };
      const reviewed = await reviewedReplacement(user);
      const next = { id: again, creditKey: key(), invoiceKey: key(), expected, reviewed };
      await expect(user.mutation(api.invoices.replace, next)).rejects.toThrow();
    }
  });

  it("takes away an advance payment that never happened", async () => {
    const { user, clientId } = await business(backend());
    const { id } = await issue(user, clientId, { prepaidDate: "2026-11-20" });
    const replace = async () =>
      user.mutation(api.invoices.replace, {
        id,
        creditKey: key(),
        invoiceKey: key(),
        expected: { paidOn: "2026-12-20", paidCents: 100_000 },
        reviewed: await reviewedReplacement(user),
      });
    // Until something is paid, nobody knows that it is wrong.
    await expect(replace()).rejects.toThrow("payment");
    await pay(user, id, 100_000, { date: "2026-12-20" });
    const made = await replace();
    const replacement = await user.query(api.invoices.get, { id: made.id });
    expect(replacement).toMatchObject({ status: "paid", balanceCents: 0 });
    expect(replacement?.document.prepaidDate).toBeUndefined();
  });

  it("refunds a paid invoice and never credits more than was charged", async () => {
    const { user, clientId } = await business(backend());
    const { id } = await issue(user, clientId);
    await pay(user, id, 100_000);
    const creditKey = key();
    await user.mutation(api.invoices.startCredit, { id, key: creditKey });
    const { input, version } = (await user.query(api.invoices.draft, { key: creditKey }))!;
    const doubled = { ...input, creditReason: "x", lines: [...input.lines, ...input.lines] };
    await expect(send(user, { key: creditKey, base: version, draft: doubled })).rejects.toThrow(
      "creditTooLarge",
    );

    await send(user, {
      key: creditKey,
      base: version,
      draft: { ...input, creditReason: "Cancelled" },
    });
    expect(await user.query(api.invoices.get, { id })).toMatchObject({
      status: "refund",
      balanceCents: -100_000,
    });
    await pay(user, id, 100_000, { kind: "refund" });
    expect(await december(user)).toMatchObject({ turnoverCents: 0, taxableCents: 0 });
    expect(await user.query(api.invoices.get, { id })).toMatchObject({ balanceCents: 0 });
  });
});

describe("sharing", () => {
  it("opens a document only while its link is active", async () => {
    const t = backend();
    const { user, clientId } = await business(t);
    const { id } = await issue(user, clientId);
    const token = TOKEN;
    const share = (value: string) => user.mutation(api.invoices.share, { id, token: value });
    await expect(share("short")).rejects.toThrow("token");
    await share(token);
    await share(token);
    // The address may have been sent already, so it never changes silently.
    await expect(share("b".repeat(32))).rejects.toThrow("linkChanged");
    const second = await issue(user, clientId);
    await expect(user.mutation(api.invoices.share, { id: second.id, token })).rejects.toThrow(
      "linkChanged",
    );
    expect(await t.query(api.sharedInvoices.get, { token })).toMatchObject({
      document: { number: "INV-00001" },
      balanceCents: 100_000,
    });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const { pdfUrl } = (await t.query(api.sharedInvoices.get, { token }))!;
    const { pathname, search } = new URL(pdfUrl!);
    const pdf = await t.fetch(pathname + search);
    expect((await PDFDocument.load(await pdf.arrayBuffer())).getTitle()).toBe("Invoice INV-00001");

    await user.mutation(api.invoices.unshare, { id });
    expect(await t.query(api.sharedInvoices.get, { token })).toBeNull();
    expect((await t.fetch(pathname + search)).status).toBe(404);
    expect((await t.fetch(pathname)).status).toBe(404);
  });
});

describe("logo", () => {
  const design = async (user: User, change: Partial<Branding>, bytes: ArrayBuffer) => {
    const { branding: before } = await user.query(api.companies.get, {});
    const after = { ...before, ...change };
    const { logoId: replacedLogo } = await user.query(api.companies.get, {});
    await user.action(api.companies.updateDesignWithLogo, { before, after, bytes, replacedLogo });
  };
  const png = () => {
    const bytes = new Uint8Array(33);
    bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    new DataView(bytes.buffer).setUint32(16, 300);
    new DataView(bytes.buffer).setUint32(20, 120);
    return bytes.buffer;
  };

  it("accepts images and refuses anything else", async () => {
    const { user } = await business(backend());
    const script = new TextEncoder().encode("<svg onload=alert(1)>").buffer as ArrayBuffer;
    await expect(design(user, { accent: "#1F5FBF" }, script)).rejects.toThrow("invalidImage");
    const before = await user.query(api.companies.get, {});
    expect(before).toMatchObject({ logo: null, branding: DEFAULT_BRANDING });
    await design(user, { accent: "#1F5FBF" }, png());
    expect(await user.query(api.companies.get, {})).toMatchObject({
      logo: { width: 300, height: 120 },
      branding: { accent: "#1F5FBF" },
    });
  });

  it("is saved with the rest of the look or not at all", async () => {
    const t = backend();
    const { user } = await business(t);
    await expect(design(user, { accent: "blue" }, png())).rejects.toThrow("accent");
    expect((await user.query(api.companies.get, {})).logo).toBeNull();
    expect(await t.run((ctx) => ctx.db.system.query("_storage").collect())).toEqual([]);

    await design(user, {}, png());
    const { branding: before, logoId } = await user.query(api.companies.get, {});
    const update = (accent: string, removedLogo?: string | null) =>
      user.mutation(api.companies.updateDesign, {
        before,
        after: { ...before, accent },
        removedLogo: removedLogo ?? undefined,
      });
    await update("#1F5FBF");
    // Another window chose a colour meanwhile, so the logo stays too.
    await expect(update("#C2410C", logoId)).rejects.toThrow("changedElsewhere");
    // Or another logo: taking away the old one does not take away that.
    await design(user, {}, png());
    await expect(update("#1F5FBF", logoId)).rejects.toThrow("changedElsewhere");
    const { logoId: newer } = await user.query(api.companies.get, {});
    expect(newer).not.toBeNull();
    await update("#1F5FBF", newer);
    expect((await user.query(api.companies.get, {})).logo).toBeNull();
    expect(await t.run((ctx) => ctx.db.system.query("_storage").collect())).toEqual([]);
  });

  it("does not appear on invoices issued before it", async () => {
    const { user, clientId } = await business(backend());
    const { id } = await issue(user, clientId);
    await design(user, {}, png());
    expect((await user.query(api.invoices.get, { id }))?.logo).toBeNull();
  });
});

describe("account", () => {
  it("erases every record of the company and nobody else's", async () => {
    const t = backend();
    const alice = await business(t);
    const bob = await business(t);
    const { id } = await issue(alice.user, alice.clientId);
    await pay(alice.user, id, 500);
    await issue(bob.user, bob.clientId);
    await t.finishAllScheduledFunctions(vi.runAllTimers);

    await alice.user.mutation(api.account.remove, {});
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const left = await t.run(async (ctx) => {
      const tables = [
        "users",
        "consents",
        "companies",
        "clients",
        "invoices",
        "payments",
        "events",
        "months",
      ] as const;
      const counts = await Promise.all(
        tables.map(async (table) => (await ctx.db.query(table).collect()).length),
      );
      return { counts, files: (await ctx.db.system.query("_storage").collect()).length };
    });
    expect(left).toEqual({ counts: [1, 1, 1, 1, 1, 0, 1, 1], files: 1 });
    await expect(alice.user.query(api.companies.get, {})).rejects.toThrow("signedOut");
  });
});

describe("inventory", () => {
  const PAGE = { numItems: 50, cursor: null };
  const item = (description: string, overrides: Record<string, unknown> = {}) => ({
    kind: "product" as const,
    description,
    unitPriceCents: 500,
    currency: "AWG" as const,
    taxCategory: "taxable" as const,
    ...overrides,
  });
  const codes = async (user: User, filter: Record<string, unknown> = {}) => {
    const { page } = await user.query(api.items.list, {
      search: "",
      archived: false,
      paginationOpts: PAGE,
      ...filter,
    });
    return page.map(({ code }) => code);
  };

  it("gives products and services one sequence, that is never used twice", async () => {
    const t = backend();
    const { user } = await business(t);
    const other = await business(t);
    const add = (row: ReturnType<typeof item>) => user.mutation(api.items.create, { item: row });
    const first = await add(item("Pan bati"));
    await add(item("Haircut", { kind: "service" }));
    await expect(add(item(" "))).rejects.toThrow("invalidInput");
    await user.mutation(api.items.setArchived, { id: first, archived: true });
    await add(item("Batido"));
    expect(await codes(user)).toEqual([3, 2]);
    expect(await codes(user, { archived: true })).toEqual([1]);
    expect(await codes(user, { kind: "service" })).toEqual([2]);
    expect((await user.query(api.companies.get, {})).nextItem).toBe(4);
    await other.user.mutation(api.items.create, { item: item("Coffee") });
    expect(await codes(other.user)).toEqual([1]);
  });

  it("keeps the code when anything else changes, and is found by both", async () => {
    const { user } = await business(backend());
    const before = item("Pan bati");
    const id = await user.mutation(api.items.create, { item: before });
    await user.mutation(api.items.create, { item: item("Haircut", { kind: "service" }) });
    await user.mutation(api.items.update, {
      id,
      before,
      after: { ...before, kind: "service", description: "Keshi yena" },
    });
    for (const search of ["0001", "1", "keshi"]) expect(await codes(user, { search })).toEqual([1]);
    expect(await codes(user, { search: "Pan" })).toEqual([]);
    expect(await codes(user, { search: "keshi", kind: "product" })).toEqual([]);
  });

  it("takes what an app from before there were kinds sends", async () => {
    const { user } = await business(backend());
    const { kind: _, ...old } = item("Pan bati");
    const id = await user.mutation(api.items.create, { item: old });
    await user.mutation(api.items.update, {
      id,
      before: old,
      after: { ...old, unitPriceCents: 1 },
    });
    expect(await codes(user, { kind: "product" })).toEqual([1]);
  });
});

describe("receipts", () => {
  const FIRST = { numItems: 10, cursor: null };
  let nextToken = 0;
  const sale = (overrides: Record<string, unknown> = {}) => ({
    key: key(),
    token: String(++nextToken).padStart(32, "t"),
    currency: "AWG" as const,
    method: "cash" as const,
    lines: [
      { description: "Pan bati", quantityMilli: 2000, unitPriceCents: 350 },
      { description: "Batido", quantityMilli: 1500, unitPriceCents: 700 },
    ],
    ...overrides,
  });

  it("numbers every sale once, however often it is sent", async () => {
    const { user } = await business(backend());
    const first = sale();
    const id = await user.mutation(api.receipts.create, first);
    expect(await user.mutation(api.receipts.create, first)).toBe(id);
    await user.mutation(api.receipts.create, sale());
    const { page } = await user.query(api.receipts.list, { paginationOpts: FIRST });
    expect(page.map(({ number }) => number)).toEqual(["R-00002", "R-00001"]);
    expect(page[1]).toMatchObject({ totalCents: 1750, firstLine: "Pan bati", otherLines: 1 });
  });

  it("refuses a sale that is not complete, without using a number", async () => {
    const { user } = await business(backend());
    const line = { description: "Batido", quantityMilli: 1000, unitPriceCents: 700 };
    for (const lines of [
      [],
      [{ ...line, description: " " }],
      [{ ...line, description: "\u6f22" }],
      [{ ...line, quantityMilli: 0 }],
      [{ ...line, unitPriceCents: -1 }],
      [{ ...line, unitPriceCents: 0 }],
      [{ ...line, unitPriceCents: 10_000_000_000, quantityMilli: 2000 }],
      Array.from({ length: 101 }, () => line),
    ]) {
      await expect(user.mutation(api.receipts.create, sale({ lines }))).rejects.toThrow();
    }
    await expect(user.mutation(api.receipts.create, sale({ token: "short" }))).rejects.toThrow();
    const id = await user.mutation(api.receipts.create, sale());
    expect((await user.query(api.receipts.get, { id }))?.document.number).toBe("R-00001");
  });

  it("saves the customer once, however the name is typed", async () => {
    const t = backend();
    const { user, clientId } = await business(t);
    const make = async (overrides: Record<string, unknown>) => {
      const id = await user.mutation(api.receipts.create, sale(overrides));
      return (await user.query(api.receipts.get, { id }))!.clientId;
    };
    const names = async () =>
      (await t.run((ctx) => ctx.db.query("clients").collect())).map(({ name }) => name);
    expect(await make({})).toBeNull();
    expect(await make({ customer: "  " })).toBeNull();
    expect(await names()).toEqual([CLIENT.name]);

    expect(await user.query(api.clients.match, { name: "José" })).toEqual({
      known: false,
      similar: [],
    });
    const jose = await make({ customer: "José Croes" });
    expect(await make({ customer: "jose  croes" })).toBe(jose);
    expect(await names()).toEqual([CLIENT.name, "José Croes"]);
    expect((await user.query(api.clients.match, { name: "JOSE CROES" })).known).toBe(true);
    expect((await user.query(api.clients.match, { name: "José" })).similar).toEqual([
      { _id: jose, name: "José Croes" },
    ]);
    // An archived one is not saved again, and the one that was chosen wins.
    await user.mutation(api.clients.setArchived, { id: jose!, archived: true });
    expect(await make({ customer: "José Croes" })).toBe(jose);
    expect(await make({ customer: "José Croes", clientId })).toBe(clientId);
    const { page } = await user.query(api.receipts.listByClient, {
      clientId: jose!,
      paginationOpts: FIRST,
    });
    expect(page.map(({ number }) => number)).toEqual(["R-00005", "R-00004", "R-00003"]);

    const other = await business(t);
    await expect(
      other.user.mutation(api.receipts.create, sale({ customer: "José", clientId })),
    ).rejects.toThrow("notFound");
    await expect(
      other.user.query(api.receipts.listByClient, { clientId, paginationOpts: FIRST }),
    ).rejects.toThrow("notFound");
  });

  it("freezes the details of the business", async () => {
    const { user } = await business(backend());
    const id = await user.mutation(api.receipts.create, sale());
    await user.mutation(api.companies.updateIssuer, {
      before: ISSUER,
      after: { ...ISSUER, legalName: "Another name" },
    });
    const receipt = await user.query(api.receipts.get, { id });
    expect(receipt?.document.issuer.legalName).toBe(ISSUER.legalName);
  });

  it("keeps a void receipt, and shows its page until the link is turned off", async () => {
    const t = backend();
    const { user } = await business(t);
    const made = sale();
    const id = await user.mutation(api.receipts.create, made);
    const { token } = made;
    expect(await t.query(api.receipts.shared, { token })).toMatchObject({ voided: false });
    await user.mutation(api.receipts.cancel, { id });
    expect(await t.query(api.receipts.shared, { token })).toMatchObject({ voided: true });
    await user.mutation(api.receipts.unshare, { id });
    expect(await t.query(api.receipts.shared, { token })).toBeNull();
    expect(await user.query(api.receipts.get, { id })).toMatchObject({ shareToken: null });
  });

  it("is out of reach for other businesses", async () => {
    const t = backend();
    const { user } = await business(t);
    const other = await business(t);
    const id = await user.mutation(api.receipts.create, sale());
    expect(await other.user.query(api.receipts.get, { id })).toBeNull();
    expect(await user.query(api.receipts.get, { id: "nonsense" })).toBeNull();
    await expect(other.user.mutation(api.receipts.cancel, { id })).rejects.toThrow();
    await expect(other.user.mutation(api.receipts.unshare, { id })).rejects.toThrow();
    await expect(t.query(api.receipts.get, { id })).rejects.toThrow();
    const { page } = await other.user.query(api.receipts.list, { paginationOpts: FIRST });
    expect(page).toEqual([]);
  });

  it("adds up what was sold in some days, and gives their history", async () => {
    vi.useFakeTimers();
    const t = backend();
    const { user } = await business(t);
    const other = await business(t);
    // Right before and right after midnight in Aruba, at the start and at the end.
    const make = async (time: string, overrides = {}) => {
      vi.setSystemTime(Date.parse(`${time}:00Z`));
      return await user.mutation(api.receipts.create, sale({ customer: time, ...overrides }));
    };
    await make("2027-01-01T03:59");
    await make("2027-01-01T04:00");
    const id = await make("2027-01-15T15:00", { currency: "USD" });
    await user.mutation(api.receipts.cancel, { id });
    await make("2027-02-01T03:59");
    await make("2027-02-01T04:00");
    await other.user.mutation(api.receipts.create, sale());

    const january = { from: "2027-01-01", to: "2027-01-31" };
    const sales = await user.query(api.receipts.sales, january);
    expect(sales).toMatchObject({ voided: 1, dollars: false });
    expect(sales.days.map(({ day }) => day)).toEqual(["2027-01-01", "2027-01-31"]);
    expect(sales.methods).toEqual([{ method: "cash", cents: 3500, count: 2 }]);
    const { page } = await user.query(api.receipts.history, {
      ...january,
      paginationOpts: FIRST,
    });
    expect(page.map(({ number }) => number)).toEqual(["R-00002", "R-00003", "R-00004"]);
    expect(page[1]?.voidedAt).toBeDefined();
    // The page behind the QR code is not for a spreadsheet.
    expect(page[0]).not.toHaveProperty("shareToken");

    for (const days of [
      { from: "2027-01-01", to: "2027-02-01" },
      { from: "2027-01-02", to: "2027-01-01" },
      { from: "yesterday", to: "2027-01-01" },
    ]) {
      await expect(user.query(api.receipts.sales, days)).rejects.toThrow("invalidInput");
    }
    await expect(t.query(api.receipts.sales, january)).rejects.toThrow("signedOut");
  });

  it("gives the receipts of some days as they are printed", async () => {
    vi.useFakeTimers();
    const t = backend();
    const { user } = await business(t);
    const other = await business(t);
    vi.setSystemTime(Date.parse("2027-01-31T15:00:00Z"));
    const made = sale();
    const id = await user.mutation(api.receipts.create, made);
    const unshared = await user.mutation(api.receipts.create, sale());
    await user.mutation(api.receipts.cancel, { id: unshared });
    await user.mutation(api.receipts.unshare, { id: unshared });
    vi.setSystemTime(Date.parse("2027-02-01T15:00:00Z"));
    await user.mutation(api.receipts.create, sale());

    const january = { from: "2027-01-01", to: "2027-01-31", paginationOpts: FIRST };
    const { page } = await user.query(api.receipts.documents, january);
    expect(page).toHaveLength(2);
    const { document } = (await user.query(api.receipts.get, { id }))!;
    expect(page[0]).toEqual({ document, shareToken: made.token });
    expect(page[1]).toMatchObject({ document: { voided: true }, shareToken: null });
    expect((await other.user.query(api.receipts.documents, january)).page).toEqual([]);
    await expect(t.query(api.receipts.documents, january)).rejects.toThrow("signedOut");
  });

  it("is erased with the account", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    const t = backend();
    const { user } = await business(t);
    const made = sale();
    await user.mutation(api.receipts.create, made);
    await user.mutation(api.account.remove, {});
    expect(await t.query(api.receipts.shared, { token: made.token })).toBeNull();
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect(await t.run((ctx) => ctx.db.query("receipts").collect())).toEqual([]);
  });
});

describe("voice notes", () => {
  const SALE = {
    customer: "",
    currency: "AWG" as const,
    method: "cash" as const,
    lines: [{ id: "a", description: "Haircut", quantityMilli: 1000, unitPriceCents: 3000 }],
  };
  const note = (overrides: Record<string, unknown> = {}) => ({
    bytes: new Uint8Array([1, 2, 3]).buffer,
    type: "audio/webm",
    sale: SALE,
    ...overrides,
  });
  type Call = { name: string; arguments: object };
  /** OpenAI, saying what it is told: the text of the note, and one call for each turn. */
  function openAI(text: string, calls: Call[] = []) {
    const requests: string[] = [];
    vi.stubEnv("OPENAI_API_KEY", "test");
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      // The client looks at what an answer is made of before it sends a file.
      if (url.startsWith("data:")) return new Response("");
      if (url.endsWith("/audio/transcriptions")) return Response.json({ text });
      requests.push(String(init?.body));
      const call = calls.shift();
      if (!call) return Response.json({ error: { message: "No more" } }, { status: 400 });
      return Response.json({
        id: "resp_1",
        object: "response",
        status: "completed",
        output: [
          {
            type: "function_call",
            id: `fc_${requests.length}`,
            call_id: `call_${requests.length}`,
            name: call.name,
            arguments: JSON.stringify(call.arguments),
            status: "completed",
          },
        ],
        usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 },
      });
    });
    return requests;
  }
  const change = (line: number) => ({
    name: "update_receipt",
    arguments: {
      customer: null,
      currency: null,
      method: "card",
      add: [],
      change: [
        {
          line,
          description: null,
          quantity: null,
          price: 40,
          price_is_for: "each",
          saved_item: null,
        },
      ],
      remove: [],
    },
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("says what changes, and makes no receipt", async () => {
    const { user } = await business(backend());
    const requests = openAI("Sorry, the haircut was 40, by card", [change(7), change(1)]);
    expect(await user.action(api.voice.listen, note())).toEqual({
      transcript: "Sorry, the haircut was 40, by card",
      changes: { set: [{ id: "a", unitPriceCents: 4000 }], add: [], remove: [], method: "card" },
    });
    // It corrected itself after the line that does not exist.
    expect(requests).toHaveLength(2);
    expect(requests[0]).toContain("Haircut");
    expect(JSON.parse(requests[0]!)).toMatchObject({ store: false });
    const { page } = await user.query(api.receipts.list, {
      paginationOpts: { numItems: 5, cursor: null },
    });
    expect(page).toEqual([]);
  });

  it("changes nothing when nothing was said", async () => {
    const { user } = await business(backend());
    openAI("Hello", [{ name: "nothing_to_do", arguments: {} }]);
    expect(await user.action(api.voice.listen, note())).toEqual({
      transcript: "Hello",
      changes: null,
    });
    expect(openAI("  ")).toEqual([]);
    expect(await user.action(api.voice.listen, note())).toEqual({ transcript: "", changes: null });
  });

  it("points at what a note is about while it is said, and at nothing without a key", async () => {
    const t = backend();
    const { user } = await business(t);
    let sure: Record<string, number> = { "a.price": 0.9, "a.quantity": 0.5, currency: 0.1 };
    const requests: { questions: Record<string, unknown>; state: object }[] = [];
    vi.stubEnv("OPENAI_API_KEY", "test");
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      if (url.endsWith("/realtime/client_secrets")) return Response.json({ value: "ek_1" });
      const request = JSON.parse(String(init?.body));
      requests.push(request);
      const answers = Object.keys(request.questions).map((name) => [
        name,
        { type: "noul", noul: sure[name] ?? 0 },
      ]);
      return Response.json({ answers: Object.fromEntries(answers) });
    });
    const note = await user.mutation(api.voice.start, { key: key() });
    const said = { note, transcript: "Sorry, the haircut", sale: SALE, lit: [] as string[] };
    expect(await user.action(api.voice.follow, { note })).toBeNull();
    expect(await user.action(api.voice.point, said)).toEqual([]);
    expect(requests).toEqual([]);

    vi.stubEnv("JEV_API_KEY", "test");
    await expect(t.action(api.voice.follow, { note })).rejects.toThrow(/signedOut/);
    // An app from before there were credits goes without the live text.
    expect(await user.action(api.voice.follow, {})).toBeNull();
    await expect(t.action(api.voice.point, said)).rejects.toThrow(/signedOut/);
    expect(await user.action(api.voice.follow, { note })).toBe("ek_1");
    expect(await user.action(api.voice.point, said)).toEqual(["a.price"]);
    expect(requests[0]).toMatchObject({ state: { voice_note: "Sorry, the haircut" } });
    // What shimmers already needs less to go on.
    expect(await user.action(api.voice.point, { ...said, lit: ["a.quantity"] })).toEqual([
      "a.quantity",
      "a.price",
    ]);
    // A line that is taken off shimmers whole.
    sure = { "a.removed": 0.9 };
    expect(await user.action(api.voice.point, said)).toEqual([
      "a.description",
      "a.quantity",
      "a.price",
    ]);
    await expect(
      user.action(api.voice.point, { ...said, transcript: "a".repeat(4001) }),
    ).rejects.toThrow(/invalidInput/);
  });

  it("refuses strangers, other files and too many notes, before they cost anything", async () => {
    const t = backend();
    const { user } = await business(t);
    const requests = openAI("");
    await expect(t.action(api.voice.listen, note())).rejects.toThrow(/signedOut/);
    for (const wrong of [
      { type: "text/html" },
      { bytes: new ArrayBuffer(0) },
      { bytes: new ArrayBuffer(3_000_001) },
    ]) {
      await expect(user.action(api.voice.listen, note(wrong))).rejects.toThrow(/invalidInput/);
    }
    for (let sent = 0; sent < 20; sent++) await user.action(api.voice.listen, note());
    await expect(user.action(api.voice.listen, note())).rejects.toThrow(/tooFast/);
    expect(requests).toEqual([]);
  });

  it("fails with a message of its own", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { user } = await business(backend());
    openAI("A haircut", []);
    await expect(user.action(api.voice.listen, note())).rejects.toThrow(/voiceFailed/);
    vi.restoreAllMocks();
  });
});

describe("credits", () => {
  const SALE = { customer: "", currency: "AWG" as const, method: "cash" as const, lines: [] };
  const RECORDING = { bytes: new ArrayBuffer(60_000), type: "audio/webm", sale: SALE };
  const HEARD = {
    ...{ customer: "Jon", currency: null, method: null },
    ...{ add: [], change: [], remove: [] },
  };
  const AGENT = {
    input_tokens: 1326,
    output_tokens: 118,
    input_tokens_details: { cached_tokens: 0, cache_write_tokens: 1204 },
  };
  /** The providers, with what they said for a real note of 12 seconds. */
  function providers({
    seconds = 13,
    says = "update_receipt",
    during = async () => {},
    refuses = false,
  }: {
    seconds?: number;
    says?: string;
    during?: () => Promise<unknown>;
    refuses?: boolean;
  } = {}) {
    vi.stubEnv("OPENAI_API_KEY", "test");
    vi.stubEnv("JEV_API_KEY", "test");
    vi.stubGlobal("fetch", async (request: RequestInfo | URL, init?: RequestInit) => {
      const url = String(request instanceof Request ? request.url : request);
      if (url.startsWith("data:")) return new Response("");
      if (url.endsWith("/client_secrets")) return Response.json({ value: "ek_1" });
      if (url.endsWith("/systemone")) {
        return Response.json({ answers: {}, usage: { input_tokens: 774, output_tokens: 172 } });
      }
      if (url.endsWith("/audio/transcriptions")) {
        await during();
        if (refuses) return Response.json({ error: {} }, { status: 400 });
        return Response.json({ text: "For Jon", usage: { type: "duration", seconds } });
      }
      const call = { id: "fc", call_id: "c", name: says, status: "completed" };
      const args = JSON.stringify(says === "update_receipt" ? HEARD : {});
      expect(String(init?.body)).toContain("For Jon");
      return Response.json({
        id: "resp",
        object: "response",
        status: "completed",
        output: [{ type: "function_call", ...call, arguments: args }],
        usage: { ...AGENT, total_tokens: 1444 },
      });
    });
  }
  const notes = (t: Backend) => t.run((ctx) => ctx.db.query("voiceNotes").collect());
  const left = async (user: User) => (await user.query(api.credits.get, {})).left;
  /** Leaves the account with this many. */
  const leave = async (t: Backend, user: User, credits: number) => {
    const { _id } = await user.query(api.companies.get, {});
    await t.mutation(internal.credits.grant, { companyId: _id, credits: credits - 100 });
  };
  const open = (user: User) => user.mutation(api.voice.start, { key: key() });
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it("starts with a hundred, and a note takes one for every 30 seconds", async () => {
    const t = backend();
    const { user } = await business(t);
    expect(await user.query(api.credits.get, {})).toEqual({
      left: 100,
      granted: 100,
      held: 0,
      requested: false,
    });
    // It is set aside from the start. The same request twice is one note.
    const again = { key: key() };
    const note = await user.mutation(api.voice.start, again);
    expect(await user.mutation(api.voice.start, again)).toBe(note);
    expect(await user.query(api.credits.get, {})).toMatchObject({ left: 99, held: 1 });
    providers();
    await user.action(api.voice.listen, { note, ...RECORDING });
    expect(await user.query(api.credits.get, {})).toMatchObject({ left: 99, held: 0 });
    providers({ seconds: 31 });
    await user.action(api.voice.listen, { note: await open(user), ...RECORDING });
    expect(await left(user)).toBe(98);
    providers({ seconds: 62 });
    await user.action(api.voice.listen, { note: await open(user), ...RECORDING });
    expect(await left(user)).toBe(95);
    // A recording sent twice, or by an app without credits, is another note.
    providers();
    await user.action(api.voice.listen, { note, ...RECORDING });
    await user.action(api.voice.listen, RECORDING);
    expect(await left(user)).toBe(93);
    expect((await notes(t)).map(({ credits }) => credits)).toEqual([1, 1, 3, 1, 1]);
  });

  it("gives the credit back when the note was of no use", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const t = backend();
    const { user } = await business(t);
    const other = await business(t);
    providers({ says: "nothing_to_do" });
    await user.action(api.voice.listen, { note: await open(user), ...RECORDING });
    expect(await left(user)).toBe(100);

    const cancelled = await open(user);
    await other.user.mutation(api.voice.cancel, { note: cancelled });
    expect(await left(user)).toBe(99);
    await user.mutation(api.voice.cancel, { note: cancelled });
    await user.mutation(api.voice.cancel, { note: cancelled });
    expect(await left(user)).toBe(100);

    // Cancelled while it was read: free at once, and without the changes.
    const late = await open(user);
    const cancel = async () => {
      await user.mutation(api.voice.cancel, { note: late });
      expect(await user.query(api.credits.get, {})).toMatchObject({ left: 100, held: 0 });
    };
    providers({ during: cancel });
    expect(await user.action(api.voice.listen, { note: late, ...RECORDING })).toMatchObject({
      changes: null,
    });
    expect(await left(user)).toBe(100);
    // What it used is counted all the same.
    expect((await notes(t)).at(-1)!.usage.transcribe).toMatchObject({ calls: 1, seconds: 13 });

    // Cancelled right before the recording arrived.
    const early = { note: cancelled, ...RECORDING };
    await expect(user.action(api.voice.listen, early)).rejects.toThrow(/voiceFailed/);
    expect(await left(user)).toBe(100);

    const failed = await open(user);
    providers({ refuses: true });
    await expect(user.action(api.voice.listen, { note: failed, ...RECORDING })).rejects.toThrow(
      /voiceFailed/,
    );
    expect(await left(user)).toBe(100);

    // The app closed and never said.
    await open(user);
    expect(await left(user)).toBe(99);
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect(await left(user)).toBe(100);
    expect((await notes(t)).map(({ outcome }) => outcome)).toEqual([
      "nothing",
      "cancelled",
      "cancelled",
      "failed",
      "lost",
    ]);
    vi.restoreAllMocks();
  });

  it("never goes below zero, and then takes a request for more", async () => {
    const t = backend();
    const { user } = await business(t);
    providers({ seconds: 90 });
    await expect(user.mutation(api.credits.request, {})).rejects.toThrow(/invalidInput/);
    await leave(t, user, 2);
    // The second device cannot spend the credit of the first.
    const first = await open(user);
    const second = await open(user);
    await expect(open(user)).rejects.toThrow(/noCredits/);
    await user.mutation(api.voice.cancel, { note: second });
    await user.action(api.voice.listen, { note: first, ...RECORDING });
    expect(await left(user)).toBe(0);
    await expect(open(user)).rejects.toThrow(/noCredits/);
    await expect(user.action(api.voice.listen, RECORDING)).rejects.toThrow(/noCredits/);

    await user.mutation(api.credits.request, {});
    await user.mutation(api.credits.request, {});
    expect(await user.query(api.credits.get, {})).toMatchObject({ left: 0, requested: true });
    const requests = await t.run((ctx) => ctx.db.query("creditRequests").collect());
    expect(requests).toMatchObject([{ left: 0 }]);
    await t.mutation(internal.credits.grant, { companyId: requests[0]!.companyId, credits: 50 });
    expect(await user.query(api.credits.get, {})).toMatchObject({ left: 50, requested: false });
    await expect(t.query(api.credits.get, {})).rejects.toThrow(/signedOut/);
  });

  it("counts what each provider said, once, in the day of the note", async () => {
    const t = backend();
    const { user } = await business(t);
    providers();
    const note = await open(user);
    expect(await user.action(api.voice.follow, { note })).toBe("ek_1");
    // One live text for each note.
    expect(await user.action(api.voice.follow, { note })).toBeNull();
    const said = { note, transcript: "For", sale: SALE, lit: [] };
    await user.action(api.voice.point, said);
    await user.action(api.voice.point, said);
    await user.action(api.voice.listen, { note, ...RECORDING });
    await user.mutation(api.voice.followed, { note, seconds: 13, source: "openai" });
    await user.mutation(api.voice.followed, { note, seconds: 1, source: "app" });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    await t.mutation(internal.voice.finish, { note });

    const { total, days } = await t.query(internal.credits.costs, {});
    expect(days).toHaveLength(1);
    expect(days[0]).toMatchObject({ day: "2026-12-20", notes: 1, credits: 1 });
    expect(total.usage).toMatchObject({
      transcribe: { calls: 1, seconds: 13 },
      live: { calls: 1, seconds: 13 },
      agent: { calls: 1, input: 1326, cached: 0, cacheWrite: 1204, output: 118 },
      jev: { calls: 2, input: 1548 },
      estimated: { calls: 0, cost: 0 },
    });
    // 13 s at $0.0045 and at $0.017 a minute, 122 new and 1,204 written tokens, 118 out, and Jev.
    const dollars =
      (13 * 0.0045) / 60 +
      (13 * 0.017) / 60 +
      (122 * 0.2 + 1204 * 0.25 + 118 * 1.2 + 1548 * 0.042) / 1e6;
    expect(total.dollars).toBeCloseTo(dollars, 12);
  });

  it("estimates the live text that nobody told, and says so", async () => {
    const t = backend();
    const { user } = await business(t);
    providers();
    const sent = await open(user);
    await user.action(api.voice.follow, { note: sent });
    await user.action(api.voice.listen, { note: sent, ...RECORDING });
    const lost = await open(user);
    await user.action(api.voice.follow, { note: lost });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    // As long as the recording, or as the longest note.
    expect((await notes(t)).map(({ usage }) => usage.live.seconds)).toEqual([13, 120]);
    const { total } = await t.query(internal.credits.costs, {});
    expect(total.usage.estimated.calls).toBe(2);
    expect(total.estimatedDollars).toBeCloseTo((133 * 0.017) / 60, 12);
  });

  it("stops the live text of who cancels all the time", async () => {
    const t = backend();
    const { user } = await business(t);
    providers();
    for (let index = 0; index < 20; index++) {
      const note = await open(user);
      expect(await user.action(api.voice.follow, { note })).toBe("ek_1");
      await user.mutation(api.voice.cancel, { note });
      vi.advanceTimersByTime(60_000);
    }
    expect(await user.action(api.voice.follow, { note: await open(user) })).toBeNull();
  });

  it("does not start again for who deletes the account and comes back", async () => {
    const t = backend();
    const { user } = await business(t);
    const profile = { id: "1234567890", emailVerified: true };
    const method = { name: "google" as const, profile };
    const userId = (await t.run((ctx) => ctx.db.query("users").first()))!._id;
    await t.mutation(internal.users.refreshFromGoogle, { method, userId });
    providers();
    await user.action(api.voice.listen, RECORDING);
    await user.mutation(api.account.remove, {});
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect(await notes(t)).toEqual([]);
    // What it cost is still known, and not whose it was.
    expect((await t.query(internal.credits.costs, {})).total).toMatchObject({
      notes: 1,
      credits: 1,
    });
    const kept = await t.run((ctx) => ctx.db.query("credits").collect());
    expect(kept).toMatchObject([{ granted: 100, used: 1 }]);
    expect(kept[0]!.userId).toBeUndefined();
    expect(JSON.stringify(kept)).not.toContain(profile.id);

    const back = await t.mutation(internal.users.createFromGoogle, { method });
    const wallets = await t.run((ctx) => ctx.db.query("credits").collect());
    expect(wallets).toMatchObject([{ userId: back, used: 1 }]);
    await t.mutation(internal.users.createFromGoogle, {
      method: { ...method, profile: { ...profile, id: "another" } },
    });
    expect(await t.run((ctx) => ctx.db.query("credits").collect())).toHaveLength(2);
  });
});

describe("coming back to the app for phones", () => {
  it("passes on the code and nothing else", async () => {
    const response = await backend().fetch(
      "/app/return?convexAuthCode=a%26b&next=https://evil.test",
    );
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("shoco://signed-in?convexAuthCode=a%26b");
  });

  it("tells that the person said no", async () => {
    const response = await backend().fetch("/app/return?convexAuthError=access_denied");
    expect(response.headers.get("location")).toBe(
      "shoco://signed-in?convexAuthError=access_denied",
    );
  });
});

describe("sales with invoices", () => {
  const DECEMBER = { from: "2026-12-01", to: "2026-12-31" };

  it("adds up what was invoiced, and the payments of the same days", async () => {
    const t = backend();
    const { user, clientId } = await business(t);
    const other = await business(t);
    await issue(other.user, other.clientId);
    const { id } = await issue(user, clientId);
    const before = await issue(user, clientId, { issueDate: "2026-11-30" });
    const gone = await issue(user, clientId);
    await user.mutation(api.invoices.saveDraft, {
      key: key(),
      base: null,
      draft: draft(clientId),
    });
    await pay(user, id, 30_000);
    await pay(user, before.id, 10_000, { method: "cash" });
    await credit(user, id, (index) => index === 1);
    await credit(user, gone.id, () => true);
    // One that is only a draft takes nothing off.
    await user.mutation(api.invoices.startCredit, { id, key: key() });

    const sales = await user.query(api.invoices.sales, DECEMBER);
    expect(sales.days).toEqual([{ day: "2026-12-01", cents: 60_000, count: 1 }]);
    expect(sales.products.filter(({ cents }) => cents !== 0)).toMatchObject([
      { name: "Work", cents: 60_000 },
    ]);
    expect(sales.customers).toMatchObject([{ name: CLIENT.name, cents: 60_000, count: 1 }]);
    expect(sales.methods).toEqual([
      { method: "bank", cents: 30_000, count: 1 },
      { method: "cash", cents: 10_000, count: 1 },
    ]);
    expect(sales).toMatchObject({ credited: true, paidCents: 30_000, owedCents: 30_000 });
  });

  it("counts a replaced invoice once", async () => {
    const { user, clientId } = await business(backend());
    const { id } = await issue(user, clientId, { issueDate: "2026-12-10" });
    await pay(user, id, 40_000);
    await user.mutation(api.invoices.replace, {
      id,
      creditKey: key(),
      invoiceKey: key(),
      expected: { paidOn: "2026-12-05", paidCents: 40_000 },
      reviewed: await reviewedReplacement(user),
    });
    const sales = await user.query(api.invoices.sales, DECEMBER);
    expect(sales.days).toEqual([{ day: "2026-12-20", cents: 100_000, count: 1 }]);
    expect(sales.methods).toEqual([{ method: "bank", cents: 40_000, count: 1 }]);
  });

  it("takes a month at most, from whoever is signed in", async () => {
    const t = backend();
    const { user } = await business(t);
    for (const days of [
      { from: "2026-12-01", to: "2027-01-01" },
      { from: "2026-12-02", to: "2026-12-01" },
      { from: "yesterday", to: "2026-12-01" },
    ]) {
      await expect(user.query(api.invoices.sales, days)).rejects.toThrow("invalidInput");
    }
    await expect(t.query(api.invoices.sales, DECEMBER)).rejects.toThrow("signedOut");
  });
});
