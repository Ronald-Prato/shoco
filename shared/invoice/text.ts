/** Text measuring and wrapping based on the generated font metrics. */
import { FONT_METRICS } from "./fonts/metrics";
import type { Branding } from "./model";

export type FontFamily = Branding["font"];
export type FontWeight = "regular" | "medium" | "bold";

const FALLBACK = "?";

function metricsFor(family: FontFamily, weight: FontWeight): Record<string, number> {
  return FONT_METRICS[family][weight];
}

/** Replaces characters the embedded fonts cannot draw, keeping the base letter when possible. */
export function sanitize(text: string, family: FontFamily): string {
  const widths = metricsFor(family, "regular");
  let output = "";
  for (const char of text.normalize("NFC").replace(/\t/g, " ").replace(/\r/g, "")) {
    if (char === "\n" || char in widths) output += char;
    else {
      const base = char.normalize("NFD")[0] ?? "";
      output += base in widths ? base : FALLBACK;
    }
  }
  return output;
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
