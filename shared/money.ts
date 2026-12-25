/** Money is always an integer number of cents. Quantities are integer thousandths. */
import type { DocumentLanguage, Currency } from "./invoice/model";

export type NumberLocale = DocumentLanguage | "es";

export const QUANTITY_SCALE = 1000;
export const RATE_SCALE = 10_000;
export const BPS_SCALE = 10_000;

/** Largest amount a single line, payment or document may reach: 100 million. */
export const MAX_CENTS = 10_000_000_000;

/** Rounds half away from zero, so a refund mirrors the charge it reverses. */
export function roundCents(value: number): number {
  const rounded = Math.sign(value) * Math.round(Math.abs(value));
  return rounded === 0 ? 0 : rounded;
}

export function lineTotal(quantityMilli: number, unitPriceCents: number): number {
  return roundCents((quantityMilli * unitPriceCents) / QUANTITY_SCALE);
}

export function applyBps(cents: number, bps: number): number {
  return roundCents((cents * bps) / BPS_SCALE);
}

/** Converts to florin cents with the exchange rate stored on the document. */
export function toAwg(cents: number, awgRate: number): number {
  return roundCents((cents * awgRate) / RATE_SCALE);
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

/**
 * Splits typed input into whole and fraction digits.
 *
 * People in Aruba type both 1,250.50 and 1.250,50. The last separator is the
 * decimal one, unless it is followed by exactly three digits and `grouping` is on.
 */
function splitNumber(input: string, grouping: boolean): { whole: string; fraction: string } | null {
  const text = input.replace(/[\s\u00a0]/g, "");
  if (!/^\d[\d.,]*$|^[.,]\d+$/.test(text)) return null;
  const last = Math.max(text.lastIndexOf("."), text.lastIndexOf(","));
  if (last === -1) return { whole: text, fraction: "" };
  const separator = text[last]!;
  const repeated = text.indexOf(separator) !== last;
  const tail = text.slice(last + 1);
  if (repeated || (grouping && tail.length === 3 && last > 0)) {
    return { whole: text.replace(/[.,]/g, ""), fraction: "" };
  }
  return { whole: text.slice(0, last).replace(/[.,]/g, "") || "0", fraction: tail };
}

export function parseMoney(input: string): number | null {
  const parts = splitNumber(input, true);
  if (!parts || parts.fraction.length > 2) return null;
  const cents = Number(parts.whole) * 100 + Number(parts.fraction.padEnd(2, "0"));
  return cents <= MAX_CENTS ? cents : null;
}

export function parseQuantity(input: string): number | null {
  const parts = splitNumber(input, false);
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

/** Editable text for an amount: no currency and no thousands separator. */
export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2);
}
