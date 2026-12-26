/** Money is always an integer number of cents. Quantities are integer thousandths. */
import type { DocumentLanguage, Currency } from "./invoice/model";

export type NumberLocale = DocumentLanguage | "es";

export const QUANTITY_SCALE = 1000;
export const RATE_SCALE = 10_000;
export const BPS_SCALE = 10_000;

/** Largest amount a single line, payment or document may reach: 100 million. */
export const MAX_CENTS = 10_000_000_000;

/**
 * a × b ÷ divisor, rounded half away from zero so a refund mirrors the charge it
 * reverses. The product may not fit in a number, so it is worked out with BigInt.
 */
export function mulDiv(a: number, b: number, divisor: number): number {
  const product = BigInt(a) * BigInt(b);
  const size = BigInt(divisor);
  const absolute = product < 0n ? -product : product;
  const rounded = (2n * absolute + size) / (2n * size);
  return Number(product < 0n ? -rounded : rounded);
}

export function lineTotal(quantityMilli: number, unitPriceCents: number): number {
  return mulDiv(quantityMilli, unitPriceCents, QUANTITY_SCALE);
}

export function applyBps(cents: number, bps: number): number {
  return mulDiv(cents, bps, BPS_SCALE);
}

/** Converts to florin cents with the exchange rate stored on the document. */
export function toAwg(cents: number, awgRate: number): number {
  return mulDiv(cents, awgRate, RATE_SCALE);
}

/** A price in the other currency, in cents, at a rate in florins per dollar. */
export function convert(cents: number, from: Currency, to: Currency, awgRate: number): number {
  if (from === to) return cents;
  return from === "USD" ? toAwg(cents, awgRate) : mulDiv(cents, RATE_SCALE, awgRate);
}

function separators(locale: NumberLocale): { group: string; decimal: string } {
  return locale === "en" ? { group: ",", decimal: "." } : { group: ".", decimal: "," };
}

function groupDigits(digits: string, separator: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, separator);
}

/** Formats without Intl so the server PDF and every browser print the same text. */
export function formatAmount(cents: number, locale: NumberLocale): string {
  const { group, decimal } = separators(locale);
  const absolute = Math.abs(cents);
  const whole = groupDigits(String(Math.floor(absolute / 100)), group);
  const fraction = String(absolute % 100).padStart(2, "0");
  return `${cents < 0 ? "-" : ""}${whole}${decimal}${fraction}`;
}

export function formatMoney(cents: number, currency: Currency, locale: NumberLocale): string {
  const sign = cents < 0 ? "-" : "";
  return `${sign}${currency} ${formatAmount(Math.abs(cents), locale)}`;
}

export function formatQuantity(quantityMilli: number, locale: NumberLocale): string {
  const { group, decimal } = separators(locale);
  const whole = groupDigits(String(Math.floor(quantityMilli / QUANTITY_SCALE)), group);
  const fraction = String(quantityMilli % QUANTITY_SCALE)
    .padStart(3, "0")
    .replace(/0+$/, "");
  return fraction ? `${whole}${decimal}${fraction}` : whole;
}

/** What was typed, written the way it was understood. Left alone if it says nothing. */
export function tidy(
  text: string,
  parse: (text: string) => number | null,
  format: (value: number) => string,
): string {
  const value = parse(text);
  return value === null ? text : format(value);
}

/** Digits with an optional decimal part: 1250.5, 1250,5 or .5 */
const PLAIN = /^(\d*)(?:[.,](\d*))?$/;
/** Thousands in threes, all with the same separator, and then a different decimal one. */
const GROUPED = /^([1-9]\d{0,2}(?:([.,])\d{3})(?:\2\d{3})*)(?:(?!\2)[.,](\d*))?$/;

/**
 * Splits typed input into whole and fraction digits.
 *
 * People in Aruba type both 1,250.50 and 1.250,50. A single separator followed by
 * three digits, as in 1.250, can be thousands or decimals. `thousands` says which:
 * always, never, or only with the separator that it names. Anything irregular, as in
 * 12..50, is refused.
 */
function splitNumber(
  input: string,
  thousands: boolean | string,
): { whole: string; fraction: string } | null {
  const text = input.trim().replace(/(\d)[\s\u00a0](?=\d{3}(?!\d))/g, "$1");
  if (!/\d/.test(text)) return null;
  const plain = PLAIN.exec(text);
  const grouped = GROUPED.exec(text);
  if (grouped && (!plain || thousands === true || thousands === grouped[2])) {
    return { whole: grouped[1]!.replace(/[.,]/g, ""), fraction: grouped[3] ?? "" };
  }
  return plain && { whole: plain[1] || "0", fraction: plain[2] ?? "" };
}

export function parseMoney(input: string): number | null {
  const parts = splitNumber(input, true);
  if (!parts || parts.fraction.length > 2) return null;
  const cents = Number(parts.whole) * 100 + Number(parts.fraction.padEnd(2, "0"));
  return cents <= MAX_CENTS ? cents : null;
}

/** Quantities have up to three decimals, so 1.250 depends on how the language writes it. */
export function parseQuantity(input: string, locale: NumberLocale): number | null {
  const parts = splitNumber(input, separators(locale).group);
  if (!parts || parts.fraction.length > 3) return null;
  const milli = Number(parts.whole) * QUANTITY_SCALE + Number(parts.fraction.padEnd(3, "0"));
  return milli <= 1_000_000 * QUANTITY_SCALE ? milli : null;
}

/** Parses a percentage such as "12.5" into basis points. */
export function parsePercent(input: string): number | null {
  const parts = splitNumber(input, false);
  if (!parts || parts.fraction.length > 2) return null;
  const bps = Number(parts.whole) * 100 + Number(parts.fraction.padEnd(2, "0"));
  return bps <= BPS_SCALE ? bps : null;
}

/** Parses florins per dollar, between 1 and 5, into ten-thousandths. */
export function parseRate(input: string): number | null {
  const parts = splitNumber(input, false);
  if (!parts || parts.fraction.length > 4) return null;
  const rate = Number(parts.whole) * RATE_SCALE + Number(parts.fraction.padEnd(4, "0"));
  return rate >= RATE_SCALE && rate <= 5 * RATE_SCALE ? rate : null;
}

/** Editable text for a quantity, a percentage or a rate, with the decimals it needs. */
export function toInput(value: number, scale: number, locale: NumberLocale): string {
  return String(value / scale).replace(".", separators(locale).decimal);
}

/** Editable text for an amount: no currency and no thousands separator. */
export function centsToInput(cents: number, locale: NumberLocale): string {
  return (cents / 100).toFixed(2).replace(".", separators(locale).decimal);
}
