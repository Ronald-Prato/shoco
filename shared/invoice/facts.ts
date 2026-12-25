/**
 * What a document says besides its lines, in its own language. The drawing of the
 * page and its text version both come from here, so neither tells more than the other.
 */
import { formatDate, isIsoDate } from "../dates";
import { formatAmount, formatMoney, formatQuantity, toAwg } from "../money";
import { DOCUMENT_LABELS } from "./labels";
import type { InvoiceDocument } from "./model";

export type Fact = { label: string; value: string };
export type Party = { heading: string; name: string; details: string[] };

const written = (values: readonly (string | undefined)[]): string[] =>
  values.filter((value): value is string => Boolean(value?.trim()));

const facts = (rows: readonly (readonly [string, string | undefined])[]): Fact[] =>
  rows.flatMap(([label, value]) => (value?.trim() ? [{ label, value }] : []));

export function documentFacts(document: InvoiceDocument) {
  const { issuer, client, totals, currency, language } = document;
  const labels = DOCUMENT_LABELS[language];
  const isCredit = document.kind === "credit";
  const date = (value: string | undefined) =>
    value && isIsoDate(value) ? formatDate(value, language) : undefined;
  const persoonsnummer = `${labels.persoonsnummer} ${issuer.persoonsnummer}`;
  const kvk = issuer.kvkNumber?.trim() ? `KvK ${issuer.kvkNumber}` : undefined;
  const discounted = totals.discountCents > 0;
  return {
    title: isCredit ? labels.credit : labels.invoice,
    number: document.number ?? labels.draft,
    issuer: {
      heading: labels.from,
      name: issuer.legalName,
      details: written([
        issuer.address,
        persoonsnummer,
        kvk,
        issuer.phone,
        issuer.email,
        issuer.website,
      ]),
    } satisfies Party,
    client: {
      heading: labels.billTo,
      name: client.name,
      details: written([
        client.address,
        client.taxId?.trim() && `${labels.taxId} ${client.taxId}`,
        client.phone,
        client.email,
      ]),
    } satisfies Party,
    meta: facts([
      [isCredit ? labels.creditDate : labels.issueDate, date(document.issueDate)],
      [labels.supplyDate, date(document.supplyDate)],
      [labels.dueDate, date(document.dueDate)],
      [labels.prepaidDate, date(document.prepaidDate)],
      [labels.creditOf, document.creditOfNumber],
      [labels.reference, document.reference],
    ]),
    /** How the lines become the total. */
    sums: facts([
      [labels.subtotal, discounted ? formatAmount(totals.subtotalCents, language) : undefined],
      [
        `${labels.discount} ${formatQuantity(document.discountBps * 10, language)}%`,
        discounted ? formatAmount(-totals.discountCents, language) : undefined,
      ],
    ]),
    total: {
      label: isCredit ? labels.totalCredit : labels.total,
      value: formatMoney(totals.totalCents, currency, language),
    } satisfies Fact,
    /** Small print under the total. */
    remarks: written([
      currency === "AWG"
        ? undefined
        : `${labels.equivalent} ${formatMoney(document.awgCents ?? toAwg(totals.totalCents, document.awgRate), "AWG", language)}`,
      document.branding.showTaxNote ? labels.taxNote : undefined,
    ]),
    paragraphs: facts([
      [labels.creditReason, document.creditReason],
      // Nobody has to pay a credit note.
      [labels.payment, isCredit ? undefined : document.paymentInstructions],
      [labels.notes, document.notes],
    ]),
    /** On the foot of every page, with the identity of the business. */
    footer: document.footer?.trim() ?? "",
    identity: written([issuer.legalName, persoonsnummer, kvk]).join("  ·  "),
  };
}

export type DocumentFacts = ReturnType<typeof documentFacts>;
