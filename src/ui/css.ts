/**
 * Styles are written once, as CSS that the browser understands. This turns them into what
 * React Native does: the variables get their value, and what only a browser has goes away.
 */

export type Values = Readonly<Record<string, string | number>>;
type Style = Record<string, unknown>;

/** Nothing on a phone does what these do. */
const BROWSER_ONLY = new Set(["cursor", "touchAction", "scrollPaddingTop", "scrollPaddingBottom"]);
const POSITIONS: Record<string, string> = { fixed: "absolute", sticky: "relative" };

const ONE = /^var\(--([\w-]+)\)$/;
const ANY = /var\(--([\w-]+)\)/g;
const SUM = /^calc\((.+)\)$/;

function lookUp(name: string, values: Values): string | number {
  const value = values[name];
  if (value === undefined) throw new Error(`Nothing defines --${name}`);
  return value;
}

/** The value of a colour, a size or a longer text that mentions some. */
export function resolve(text: string, values: Values): string | number {
  const one = ONE.exec(text);
  if (one) return lookUp(one[1]!, values);
  if (!text.includes("var(")) return text;
  const full = text.replace(ANY, (_, name: string) => {
    const value = lookUp(name, values);
    return typeof value === "number" ? `${value}px` : value;
  });
  const sum = SUM.exec(full);
  if (!sum) return full;
  return sum[1]!.split("+").reduce((total, part) => total + parseFloat(part), 0);
}

export function translate(style: Style, values: Values): Style {
  const result: Style = {};
  for (const [name, value] of Object.entries(style)) {
    if (BROWSER_ONLY.has(name) || (name === "outlineStyle" && value === "none")) continue;
    if (typeof value !== "string") result[name] = value;
    else if (name === "position") result[name] = POSITIONS[value] ?? value;
    else result[name] = resolve(value, values);
  }
  return result;
}
