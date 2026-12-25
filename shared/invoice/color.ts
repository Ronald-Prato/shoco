/** Keeps any accent colour a business picks readable on paper and on screen. */
type Rgb = [number, number, number];

export const INK = "#13211E";
export const MUTED = "#5B6A66";
export const RULE = "#DFE5E3";
export const WHITE = "#FFFFFF";

export function isHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value);
}

export function hexToRgb(hex: string): Rgb {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function rgbToHex(rgb: Rgb): string {
  return `#${rgb.map((part) => Math.round(part).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((part) => {
    const value = part / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

/** Mixes `amount` (0 to 1) of `other` into `hex`. */
export function mix(hex: string, other: string, amount: number): string {
  const from = hexToRgb(hex);
  const to = hexToRgb(other);
  return rgbToHex(from.map((part, index) => part + (to[index]! - part) * amount) as Rgb);
}

/** Text colour for a filled accent area. */
export function onColor(background: string): string {
  return contrast(background, WHITE) >= 4.5 ||
    contrast(background, WHITE) >= contrast(background, INK)
    ? WHITE
    : INK;
}

/** The accent, darkened only as much as needed to be readable as text on white. */
export function accentText(accent: string): string {
  let color = accent;
  for (let step = 0; step < 20 && contrast(color, WHITE) < 4.5; step++)
    color = mix(color, INK, 0.1);
  return color;
}
