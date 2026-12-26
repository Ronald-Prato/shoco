/**
 * Aruban turnover taxes, charged on the business and included in the price.
 *
 * Sources: impuesto.aw/hoeveel-bbo-en-bavp-moet-u-betalen (every rate and its date),
 * impuesto.aw/u-bent-kleine-ondernemer (exemption up to Afl. 50,000 a year) and
 * impuesto.aw/wanneer-moet-u-aangifte-doen-en-betalen (when a sale counts).
 */
import { addMonths, monthOf } from "./dates";
import { applyBps } from "./money";
import type { TaxBasis, TaxRegime } from "./invoice/model";

export type TaxRates = { from: string; bbo: number; bavp: number; bazv: number };

/** Newest first. A rate change is a new entry: past months keep their own rates. */
const RATE_HISTORY: readonly TaxRates[] = [
  { from: "2023-01", bbo: 250, bavp: 150, bazv: 300 },
  // When the BAVP was introduced.
  { from: "2018-07", bbo: 150, bavp: 150, bazv: 300 },
];
/** The first month with known rates. */
export const FIRST_TAX_MONTH = RATE_HISTORY[RATE_HISTORY.length - 1]!.from;

export const SMALL_BUSINESS_LIMIT_CENTS = 5_000_000;

/** Null before the first month with known rates: a guess would look like an answer. */
export function ratesForMonth(month: string): TaxRates | null {
  return RATE_HISTORY.find((rates) => rates.from <= month) ?? null;
}

export type TaxDue = { bbo: number; bavp: number; bazv: number; total: number };

/** Null when the rates of the month are not known. */
export function taxOnTurnover(
  taxableCents: number,
  month: string,
  regime: TaxRegime,
): TaxDue | null {
  if (regime === "small") return { bbo: 0, bavp: 0, bazv: 0, total: 0 };
  const rates = ratesForMonth(month);
  if (!rates) return null;
  const bbo = applyBps(taxableCents, rates.bbo);
  const bavp = applyBps(taxableCents, rates.bavp);
  const bazv = applyBps(taxableCents, rates.bazv);
  return { bbo, bavp, bazv, total: bbo + bavp + bazv };
}

/** The last day to invoice something delivered on `supplyDate`. */
export function invoiceDeadline(supplyDate: string): string {
  return `${addMonths(monthOf(supplyDate), 1)}-15`;
}

/**
 * The day that a sale counts on the invoice basis: when it is invoiced, or the last day
 * to do it if that came first. Issuing an invoice late does not put off its taxes.
 */
export function taxDateOf({ issueDate, supplyDate }: { issueDate: string; supplyDate: string }) {
  const deadline = invoiceDeadline(supplyDate);
  return issueDate < deadline ? issueDate : deadline;
}

export type TaxSettings = { regime: TaxRegime; basis: TaxBasis };
/** Settings a business used to have, up to and including a month. Oldest first. */
export type PastTaxSettings = TaxSettings & { until: string };

export function taxSettingsFor(
  month: string,
  current: TaxSettings,
  history: readonly PastTaxSettings[],
): TaxSettings {
  const { regime, basis } = history.find(({ until }) => month <= until) ?? current;
  return { regime, basis };
}

/**
 * The sale months that count on a basis, as ranges after one month and up to another.
 *
 * A sale is reported once, on the basis its business had when it counted (see
 * taxDateOf): on the invoice basis in that month, on the cash basis whenever it is collected. So a
 * change of basis neither drops a sale that is still unpaid nor counts it twice.
 */
export function saleMonthsOn(
  basis: TaxBasis,
  current: TaxSettings,
  history: readonly PastTaxSettings[],
): { after: string; until: string }[] {
  let after = "";
  return [...history, { ...current, until: "9999-12" }]
    .map((period) => {
      const range = { basis: period.basis, after, until: period.until };
      after = period.until;
      return range;
    })
    .filter((range) => range.basis === basis);
}
