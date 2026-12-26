/** What the receipts of some days add up to. Everything is in florins. */
import { addDays, addMonths, monthOf, timeInAruba, todayInAruba } from "../dates";
import { awgRateOf, type Currency, type PaymentMethod } from "../invoice/model";
import { lineTotal, toAwg } from "../money";
import type { ReceiptLine } from "./model";

type Sold = { cents: number; count: number };
type Named = Sold & { key: string; name: string };

export type SalesSummary = {
  /** Only the days, methods and hours with sales. */
  days: (Sold & { day: string })[];
  methods: (Sold & { method: PaymentMethod })[];
  /** Hours of the week, from Monday at midnight: 25 is Tuesday at one. */
  hours: (Sold & { hour: number })[];
  products: (Named & { quantityMilli: number })[];
  customers: Named[];
  /** They are not in any of the sums. */
  voided: number;
  /** Some of it was paid in dollars. */
  dollars: boolean;
};

export type SoldReceipt = {
  issuedAt: number;
  currency: Currency;
  method: PaymentMethod;
  customer?: string;
  lines: ReceiptLine[];
  totalCents: number;
  voidedAt?: number;
};

/** The same thing is typed, or dictated, in more than one way. */
export function nameKey(name: string): string {
  const plain = name.normalize("NFD").replace(/\p{M}/gu, "");
  return plain.toLowerCase().replace(/\s+/g, " ").trim();
}

/** 0 is Monday. */
export function weekdayOf(day: string): number {
  return (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
}

function ofReceipt(receipt: SoldReceipt): SalesSummary {
  const { issuedAt, currency, method, customer = "", lines } = receipt;
  const none = { days: [], methods: [], hours: [], products: [], customers: [], dollars: false };
  if (receipt.voidedAt !== undefined) return { ...none, voided: 1 };
  const rate = awgRateOf(currency);
  const day = todayInAruba(issuedAt);
  const sold = { cents: toAwg(receipt.totalCents, rate), count: 1 };
  return {
    days: [{ day, ...sold }],
    methods: [{ method, ...sold }],
    hours: [{ hour: weekdayOf(day) * 24 + Number(timeInAruba(issuedAt).slice(0, 2)), ...sold }],
    products: lines.map(({ description, quantityMilli, unitPriceCents }) => ({
      key: nameKey(description),
      name: description.trim(),
      cents: toAwg(lineTotal(quantityMilli, unitPriceCents), rate),
      count: 1,
      quantityMilli,
    })),
    customers: customer.trim() ? [{ key: nameKey(customer), name: customer.trim(), ...sold }] : [],
    voided: 0,
    dollars: currency === "USD",
  };
}

/** Adds up the rows with the same key. A name keeps its latest spelling. */
function group<Row extends Sold & { quantityMilli?: number }>(
  rows: readonly Row[],
  keyOf: (row: Row) => string | number,
): Row[] {
  const groups = new Map<string | number, Row>();
  for (const row of rows) {
    const known = groups.get(keyOf(row));
    if (!known) {
      groups.set(keyOf(row), { ...row });
      continue;
    }
    const quantityMilli = (known.quantityMilli ?? 0) + (row.quantityMilli ?? 0);
    Object.assign(known, row, {
      cents: known.cents + row.cents,
      count: known.count + row.count,
      ...(row.quantityMilli === undefined ? {} : { quantityMilli }),
    });
  }
  return [...groups.values()];
}

/** From the oldest to the newest. */
export function mergeSales(parts: readonly SalesSummary[]): SalesSummary {
  return {
    days: group(
      parts.flatMap(({ days }) => days),
      ({ day }) => day,
    ),
    methods: group(
      parts.flatMap(({ methods }) => methods),
      ({ method }) => method,
    ),
    hours: group(
      parts.flatMap(({ hours }) => hours),
      ({ hour }) => hour,
    ),
    products: group(
      parts.flatMap(({ products }) => products),
      ({ key }) => key,
    ),
    customers: group(
      parts.flatMap(({ customers }) => customers),
      ({ key }) => key,
    ),
    voided: parts.reduce((sum, { voided }) => sum + voided, 0),
    dollars: parts.some(({ dollars }) => dollars),
  };
}

export const summarizeSales = (receipts: readonly SoldReceipt[]): SalesSummary =>
  mergeSales(receipts.map(ofReceipt));

/** Days, both included. */
export type Span = { from: string; to: string };

export function soldIn({ days }: SalesSummary, { from, to }: Span): Sold {
  const inside = days.filter(({ day }) => day >= from && day <= to);
  return {
    cents: inside.reduce((sum, { cents }) => sum + cents, 0),
    count: inside.reduce((sum, { count }) => sum + count, 0),
  };
}

export const PERIODS = ["week", "month", "year"] as const;
export type Period = (typeof PERIODS)[number];

/**
 * The points of the chart: 7 days, 4 weeks or 12 months up to today, and as many before
 * them. Whole weeks, so each day is compared with the same day of the week. The last month of a year is not over, so it is compared with the same days.
 */
export function periodSpans(period: Period, today: string): { now: Span[]; before: Span[] } {
  if (period === "year") {
    const months = (last: string) =>
      Array.from({ length: 12 }, (_, index): Span => {
        const month = addMonths(monthOf(last), index - 11);
        const end = addDays(`${addMonths(month, 1)}-01`, -1);
        return { from: `${month}-01`, to: index === 11 && last < end ? last : end };
      });
    const month = addMonths(monthOf(today), -12);
    const end = addDays(`${addMonths(month, 1)}-01`, -1);
    const same = `${month}${today.slice(7)}`;
    return { now: months(today), before: months(same < end ? same : end) };
  }
  const length = period === "week" ? 7 : 28;
  const days = (last: string) =>
    Array.from({ length }, (_, index): Span => {
      const day = addDays(last, index - length + 1);
      return { from: day, to: day };
    });
  return { now: days(today), before: days(addDays(today, -length)) };
}

/** The most days one request to the backend adds up. */
export const MAX_SPAN_DAYS = 31;

export function spanDays({ from, to }: Span): number {
  return (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;
}

/** Consecutive spans, joined into as few requests as the limit allows. */
export function joinSpans(spans: readonly Span[]): Span[] {
  const joined: Span[] = [];
  for (const span of spans) {
    const last = joined.at(-1);
    const longer = last && { from: last.from, to: span.to };
    if (longer && spanDays(longer) <= MAX_SPAN_DAYS) joined[joined.length - 1] = longer;
    else joined.push(span);
  }
  return joined;
}
