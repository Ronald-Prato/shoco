import { registerGoogleOauth } from "@convex-dev/auth/components/google/test";
import { registerCore, sessionIdentity } from "@convex-dev/auth/test";
import { register as registerRateLimiter } from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import { PDFDocument } from "pdf-lib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TERMS_VERSION } from "../shared/legal";
import { api, components, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";

const modules = import.meta.glob(["./**/*.ts", "!./**/*.test.ts"]);
const NOW = Date.UTC(2026, 11, 20, 15);
const ISSUER = {
  legalName: "Cunucu Studio VBA",
  address: "Oranjestad",
  persoonsnummer: "12345678",
};

let nextKey = 0;
const key = () => `test-key-${String(++nextKey).padStart(12, "0")}`;

function backend() {
  const t = convexTest({ schema, modules });
  registerCore(t);
  registerGoogleOauth(t);
  registerRateLimiter(t);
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
  const clientId = await user.mutation(api.clients.save, {
    client: { name: "Playa Kitchen NV", address: "Noord" },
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
    awgRate: 10_000,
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

const issue = (user: User, clientId: Id<"clients">, overrides = {}) =>
  user.mutation(api.invoices.issue, { key: key(), draft: draft(clientId, overrides) });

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

  it("keeps companies apart", async () => {
    const t = backend();
    const alice = await business(t);
    const eve = await business(t);
    const { id } = await issue(alice.user, alice.clientId);

    expect(await eve.user.query(api.invoices.get, { id })).toBeNull();
    await expect(eve.user.query(api.clients.get, { id: alice.clientId })).rejects.toThrow(
      "notFound",
    );
    await expect(issue(eve.user, alice.clientId)).rejects.toThrow("notFound");
    await expect(pay(eve.user, id, 100)).rejects.toThrow("notFound");
    await expect(eve.user.mutation(api.invoices.share, { id })).rejects.toThrow("notFound");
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
    const issued = await Promise.all([1, 2, 3].map(() => issue(user, clientId)));
    expect(issued.map(({ number }) => number).sort()).toEqual([
      "INV-00001",
      "INV-00002",
      "INV-00003",
    ]);
  });

  it("returns the same document when a request is retried", async () => {
    const { user, clientId } = await business(backend());
    const args = { key: key(), draft: draft(clientId) };
    const first = await user.mutation(api.invoices.issue, args);
    expect(await user.mutation(api.invoices.issue, args)).toEqual(first);
    expect((await user.query(api.companies.get, {})).nextInvoice).toBe(2);
    expect((await overview(user)).outstandingCents).toBe(100_000);
  });

  it("does not spend a number on an incomplete document", async () => {
    const { user, clientId } = await business(backend());
    await expect(issue(user, clientId, { supplyDate: "" })).rejects.toThrow("supplyDate");
    await expect(issue(user, clientId, { issueDate: "2026-12-21" })).rejects.toThrow(
      "futureIssueDate",
    );
    expect((await issue(user, clientId)).number).toBe("INV-00001");
  });

  it("freezes what was printed", async () => {
    const { user, clientId } = await business(backend());
    const { id } = await issue(user, clientId);
    await user.mutation(api.companies.updateIssuer, {
      issuer: { ...ISSUER, legalName: "New name" },
    });
    await user.mutation(api.clients.save, {
      id: clientId,
      client: { name: "Other", address: "Other" },
    });
    const invoice = await user.query(api.invoices.get, { id });
    expect(invoice?.document.issuer.legalName).toBe("Cunucu Studio VBA");
    expect(invoice?.document.client.name).toBe("Playa Kitchen NV");
  });

  it("does not let issued documents be edited or deleted", async () => {
    const { user, clientId } = await business(backend());
    const args = { key: key(), draft: draft(clientId) };
    await user.mutation(api.invoices.issue, args);
    await expect(user.mutation(api.invoices.saveDraft, args)).rejects.toThrow("notDraft");
    await expect(user.mutation(api.invoices.deleteDraft, { key: args.key })).rejects.toThrow(
      "notDraft",
    );
  });

  it("locks the next number after the first invoice", async () => {
    const { user, clientId } = await business(backend());
    const { invoicing } = await user.query(api.companies.get, {});
    await user.mutation(api.companies.updateInvoicing, { invoicing, nextInvoice: 120 });
    expect((await issue(user, clientId)).number).toBe("INV-00120");
    await expect(
      user.mutation(api.companies.updateInvoicing, { invoicing, nextInvoice: 200 }),
    ).rejects.toThrow("nextInvoice");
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

  it("undoes a payment completely", async () => {
    const { user, clientId } = await business(backend());
    const { id } = await issue(user, clientId);
    await pay(user, id, 100_000);
    const invoice = await user.query(api.invoices.get, { id });
    await user.mutation(api.payments.remove, { id: invoice!.payments[0]!._id });
    expect(await december(user)).toMatchObject({ turnoverCents: 0, taxableCents: 0 });
    expect(await overview(user)).toMatchObject({ outstandingCents: 100_000, openCount: 1 });
  });

  it("reports dollars in florins", async () => {
    const { user, clientId } = await business(backend());
    const { id } = await issue(user, clientId, { currency: "USD", awgRate: 17_900 });
    expect((await overview(user)).outstandingCents).toBe(179_000);
    await pay(user, id, 100_000);
    expect((await december(user)).turnoverCents).toBe(179_000);
  });
});

describe("credit notes", () => {
  it("corrects an invoice, on the invoice basis and with its own numbering", async () => {
    const { user, clientId } = await business(backend());
    await user.mutation(api.companies.updateTax, { tax: { regime: "standard", basis: "invoice" } });
    const { id } = await issue(user, clientId);
    const creditKey = key();
    await user.mutation(api.invoices.startCredit, { id, key: creditKey });
    const saved = await user.query(api.invoices.draft, { key: creditKey });
    expect(saved).toMatchObject({ kind: "credit", creditableCents: 100_000 });

    await expect(
      user.mutation(api.invoices.issue, { key: creditKey, draft: saved!.input }),
    ).rejects.toThrow("creditReason");
    const lines = [saved!.input.lines[0]!];
    const credit = await user.mutation(api.invoices.issue, {
      key: creditKey,
      draft: { ...saved!.input, lines, creditReason: "Not delivered" },
    });
    expect(credit.number).toBe("CN-00001");
    expect(await december(user)).toMatchObject({ turnoverCents: 40_000, taxableCents: 0 });
    expect(await user.query(api.invoices.get, { id })).toMatchObject({
      status: "open",
      creditedCents: 60_000,
      balanceCents: 40_000,
      credits: [{ number: "CN-00001" }],
    });
  });

  it("refunds a paid invoice and never credits more than was charged", async () => {
    const { user, clientId } = await business(backend());
    const { id } = await issue(user, clientId);
    await pay(user, id, 100_000);
    const creditKey = key();
    await user.mutation(api.invoices.startCredit, { id, key: creditKey });
    const { input } = (await user.query(api.invoices.draft, { key: creditKey }))!;
    const doubled = { ...input, creditReason: "x", lines: [...input.lines, ...input.lines] };
    await expect(
      user.mutation(api.invoices.issue, { key: creditKey, draft: doubled }),
    ).rejects.toThrow("creditTooLarge");

    await user.mutation(api.invoices.issue, {
      key: creditKey,
      draft: { ...input, creditReason: "Cancelled" },
    });
    expect(await user.query(api.invoices.get, { id })).toMatchObject({
      status: "credited",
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
    const token = await user.mutation(api.invoices.share, { id });
    expect(await t.query(api.sharedInvoices.get, { token })).toMatchObject({
      document: { number: "INV-00001" },
      balanceCents: 100_000,
    });
    await user.mutation(api.invoices.unshare, { id });
    expect(await t.query(api.sharedInvoices.get, { token })).toBeNull();
    expect(await user.mutation(api.invoices.share, { id })).not.toBe(token);
  });
});

describe("logo", () => {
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
    await expect(user.action(api.companies.uploadLogo, { bytes: script })).rejects.toThrow(
      "invalidImage",
    );
    await user.action(api.companies.uploadLogo, { bytes: png() });
    expect((await user.query(api.companies.get, {})).logo).toMatchObject({
      width: 300,
      height: 120,
    });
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
        "balances",
      ] as const;
      const counts = await Promise.all(
        tables.map(async (table) => (await ctx.db.query(table).collect()).length),
      );
      return { counts, files: (await ctx.db.system.query("_storage").collect()).length };
    });
    expect(left).toEqual({ counts: [1, 1, 1, 1, 1, 0, 1, 1, 1], files: 1 });
    await expect(alice.user.query(api.companies.get, {})).rejects.toThrow("signedOut");
  });
});
