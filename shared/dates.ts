/** Calendar dates travel as "YYYY-MM-DD" and months as "YYYY-MM": no time zones involved. */
import type { NumberLocale } from "./money";

const MONTHS: Record<NumberLocale, readonly string[]> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  nl: ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"],
  pap: ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "oct", "nov", "dec"],
  es: ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"],
};

/** Any other year is a slip of the keyboard. */
export const LAST_DATE = "2099-12-31";

/** A real day between 2000 and 2099. */
export function isIsoDate(value: string): boolean {
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isIsoMonth(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

/** Aruba is at UTC-4 all year. */
const clockInAruba = (now: number) => new Date(now - 4 * 60 * 60 * 1000).toISOString();

export function todayInAruba(now: number): string {
  return clockInAruba(now).slice(0, 10);
}

/** Hours and minutes, as in 14:05. */
export function timeInAruba(now: number): string {
  return clockInAruba(now).slice(11, 16);
}

/** The instant a day starts in Aruba, in milliseconds. */
export function startInAruba(date: string): number {
  return Date.parse(`${date}T04:00:00Z`);
}

/** The date has to be a valid one. */
export function addDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function monthOf(date: string): string {
  return date.slice(0, 7);
}

export function addMonths(month: string, count: number): string {
  const [year = 0, index = 1] = month.split("-").map(Number);
  return new Date(Date.UTC(year, index - 1 + count, 1)).toISOString().slice(0, 7);
}

/** The 15th of the month after the given one, moved to Monday when it is a weekend. */
export function filingDeadline(month: string): string {
  const deadline = `${addMonths(month, 1)}-15`;
  const weekday = new Date(`${deadline}T00:00:00Z`).getUTCDay();
  if (weekday === 6) return addDays(deadline, 2);
  if (weekday === 0) return addDays(deadline, 1);
  return deadline;
}

export function formatDate(date: string, locale: NumberLocale): string {
  const [year, month, day] = date.split("-");
  return `${Number(day)} ${MONTHS[locale][Number(month) - 1]} ${year}`;
}

/** A date of which the year is known. */
export function formatDay(date: string, locale: NumberLocale): string {
  return formatDate(date, locale).slice(0, -5);
}

export function formatMonth(month: string, locale: NumberLocale, withYear = true): string {
  const [year, index] = month.split("-");
  const name = MONTHS[locale][Number(index) - 1] ?? "";
  return withYear ? `${name} ${year}` : name;
}
