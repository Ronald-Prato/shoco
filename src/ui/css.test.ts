import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { resolve, translate } from "./css";
import { NIGHT, PALETTES } from "./palette";

const VALUES = { ink: "#111111", sea: "#0b6e69", clearance: 84 };

describe("translate", () => {
  it("gives variables their value", () => {
    expect(translate({ color: "var(--ink)", bottom: "var(--clearance)", flex: 1 }, VALUES)).toEqual(
      {
        color: "#111111",
        bottom: 84,
        flex: 1,
      },
    );
  });
  it("finds them inside a longer text", () => {
    expect(resolve("0 0 0 1px var(--sea), 0 0 2px var(--ink)", VALUES)).toBe(
      "0 0 0 1px #0b6e69, 0 0 2px #111111",
    );
  });
  it("adds up a calc", () => {
    expect(resolve("calc(24px + var(--clearance))", VALUES)).toBe(108);
  });
  it("leaves out what only browsers have", () => {
    const style = { cursor: "pointer", outlineStyle: "none", position: "fixed" };
    expect(translate(style, VALUES)).toEqual({ position: "absolute" });
  });
  it("does not hide a variable that nobody defined", () => {
    expect(() => resolve("var(--nothing)", VALUES)).toThrow("--nothing");
  });
});

describe("palette", () => {
  const css = readFileSync("src/ui/colors.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const [light, dark, night] = css.split(/\[data-theme="(?:dark|night)"\] \{/).map((block) =>
    Object.fromEntries(
      [...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [
        name,
        // A long one is on several lines in the style sheet.
        value!
          .replace(/\s+/g, " ")
          .replace(/\( | \)/g, (gap) => gap.trim())
          .trim(),
      ]),
    ),
  );
  it("has the same colours as the style sheet", () => {
    expect(PALETTES.light).toEqual(light);
    expect(PALETTES.dark).toEqual({ ...light, ...dark });
    expect(NIGHT).toEqual(night);
  });

  /** How bright a colour is, as the accessibility guidelines count it. */
  const brightness = (hex: string) => {
    const [red, green, blue] = [1, 3, 5].map((at) => {
      const part = parseInt(hex.slice(at, at + 2), 16) / 255;
      return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
  };
  const contrast = (one: string, other: string) => {
    const [low, high] = [brightness(one), brightness(other)].sort((a, b) => a - b);
    return (high! + 0.05) / (low! + 0.05);
  };
  const TEXTS = ["ink", "muted", "faint", "accent", "good", "danger"];
  const PAIRS = [
    ...["surface", "canvas", "tint", "raised"].flatMap((ground) =>
      TEXTS.map((text) => [text, ground]),
    ),
    ...["accent", "good", "danger"].map((text) => [text, `${text}-soft`]),
    ["sun-text", "sun-soft"],
    ["on-sun", "sun"],
    ["on-ink", "ink"],
    ["on-thumb", "thumb"],
    ["muted", "sunken"],
    ["on-dark", "panel"],
    ["panel-muted", "panel"],
  ] as [string, string][];
  it.each(["light", "dark"] as const)("can be read in the %s theme", (theme) => {
    const values = PALETTES[theme] as Record<string, string>;
    const faded = PAIRS.filter(([text, ground]) => contrast(values[text]!, values[ground]!) < 4.5);
    expect(faded).toEqual([]);
    for (const ground of ["surface", "raised"]) {
      expect(contrast(values.outline!, values[ground]!)).toBeGreaterThanOrEqual(3);
    }
    const onNight = TEXTS.filter((text) => contrast(NIGHT[text]!, values.night!) < 4.5);
    expect(onNight).toEqual([]);
  });
});
