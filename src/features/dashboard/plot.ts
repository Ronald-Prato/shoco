/** The geometry of the charts, without anything of React. */
import { formatAmount, type NumberLocale } from "@shared/money";

export type Point = { x: number; y: number };

/** Round values from zero up to the first one that covers the largest, about four steps. */
export function ticksUpTo(largest: number, steps = 4): number[] {
  if (largest <= 0) return [0];
  const rough = largest / steps;
  const size = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((factor) => factor * size).find((value) => value >= rough)!;
  return Array.from({ length: Math.ceil(largest / step) + 1 }, (_, index) => index * step);
}

/** An amount next to a gridline, given in cents. */
export function shortAmount(cents: number, largest: number, locale: NumberLocale): string {
  if (cents === 0) return "0";
  const [size, unit] =
    largest >= 100_000_000 ? [100_000_000, "M"] : largest >= 1_000_000 ? [100_000, "K"] : [100, ""];
  const text = formatAmount(Math.round((cents / size) * 100), locale);
  return `${text.replace(/[.,]?0+$/, (zeros) => (/[.,]/.test(zeros) ? "" : zeros))}${unit}`;
}

/**
 * A smooth curve that never goes higher or lower than the points it joins, so it does not
 * draw sales nobody made (Fritsch and Carlson's monotone cubic).
 */
export function curve(points: readonly Point[]): string {
  const [first, ...rest] = points;
  if (!first) return "";
  const slopes = rest.map((point, index) => {
    const from = points[index]!;
    return (point.y - from.y) / (point.x - from.x);
  });
  const tangents = points.map((_, index) => {
    const before = slopes[index - 1];
    const after = slopes[index];
    if (before === undefined || after === undefined) return before ?? after ?? 0;
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  const parts = rest.map((point, index) => {
    const from = points[index]!;
    const third = (point.x - from.x) / 3;
    const start = `${from.x + third} ${from.y + tangents[index]! * third}`;
    const end = `${point.x - third} ${point.y - tangents[index + 1]! * third}`;
    return `C${start} ${end} ${point.x} ${point.y}`;
  });
  return `M${first.x} ${first.y}${parts.join("")}`;
}

/** Part of a ring. Angles go clockwise from the top, and a whole turn is 1. */
export function arc(center: number, size: number, from: number, to: number): string {
  // A whole circle ends where it starts, and SVG would draw nothing.
  const end = Math.min(to, from + 0.9999);
  const place = (turn: number) => {
    const angle = turn * 2 * Math.PI;
    return `${center + size * Math.sin(angle)} ${center - size * Math.cos(angle)}`;
  };
  return `M${place(from)}A${size} ${size} 0 ${end - from > 0.5 ? 1 : 0} 1 ${place(end)}`;
}
