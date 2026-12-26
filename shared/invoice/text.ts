/** Text measuring and wrapping based on the generated font metrics. */
import { FONT_METRICS } from "./fonts/metrics";
import type { Branding } from "./model";

/** The ones a business can choose for its invoices, and the one of the receipts. */
export type FontFamily = Branding["font"] | "mono";
export type FontWeight = "regular" | "medium" | "bold";

const FALLBACK = "?";

function metricsFor(family: FontFamily, weight: FontWeight): Record<string, number> {
  return FONT_METRICS[family][weight];
}

/** Invisible marks that phones add around emoji and words. They print nothing. */
const INVISIBLE = /[\u00ad\u200b-\u200f\u2060\ufe00-\ufe0f\ufeff]/g;

/** The character as the fonts can draw it, losing at most its accent. Null if they cannot. */
function printable(char: string, widths: Record<string, number>): string | null {
  if (char === "\n" || char in widths) return char;
  const base = char.normalize("NFD")[0] ?? "";
  return base in widths ? base : null;
}

function characters(text: string): string[] {
  return [
    ...text
      .normalize("NFC")
      .replace(/\t/g, " ")
      .replace(/\r/g, "")
      .replace(INVISIBLE, "")
      // Dutch, as one character. Not every font has it.
      .replace(/\u0132/g, "IJ")
      .replace(/\u0133/g, "ij"),
  ];
}

/** Whether a text would print nothing at all. */
export function isBlank(text: string | undefined): boolean {
  return !text || characters(text).join("").trim() === "";
}

/** Replaces characters the embedded fonts cannot draw, keeping the base letter when possible. */
export function sanitize(text: string, family: FontFamily): string {
  const widths = metricsFor(family, "regular");
  return characters(text)
    .map((char) => printable(char, widths) ?? FALLBACK)
    .join("");
}

/** The characters that would print as a question mark, in one font or in any of them. */
export function unprintable(text: string, family?: FontFamily): string[] {
  const families: FontFamily[] = family ? [family] : ["sans", "serif", "mono"];
  const missing = (char: string) =>
    families.some((name) => printable(char, metricsFor(name, "regular")) === null);
  return [...new Set(characters(text).filter(missing))];
}

export function measure(
  text: string,
  family: FontFamily,
  weight: FontWeight,
  size: number,
): number {
  const widths = metricsFor(family, weight);
  let units = 0;
  for (const char of text) units += widths[char] ?? widths[FALLBACK] ?? 500;
  return (units * size) / 1000;
}

function breakWord(word: string, fits: (text: string) => boolean): string[] {
  const parts: string[] = [];
  let current = "";
  for (const char of word) {
    if (current && !fits(current + char)) {
      parts.push(current);
      current = char;
    } else current += char;
  }
  if (current) parts.push(current);
  return parts;
}

export function wrap(
  text: string,
  family: FontFamily,
  weight: FontWeight,
  size: number,
  maxWidth: number,
): string[] {
  const fits = (candidate: string) => measure(candidate, family, weight, size) <= maxWidth;
  const lines: string[] = [];
  for (const paragraph of sanitize(text, family).split("\n")) {
    let current = "";
    for (const word of paragraph.split(" ").filter(Boolean)) {
      const candidate = current ? `${current} ${word}` : word;
      if (fits(candidate)) {
        current = candidate;
        continue;
      }
      if (current) lines.push(current);
      const parts = fits(word) ? [word] : breakWord(word, fits);
      current = parts.pop() ?? "";
      lines.push(...parts);
    }
    lines.push(current);
  }
  while (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  return lines;
}
