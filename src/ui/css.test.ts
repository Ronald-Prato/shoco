import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { resolve, translate } from "./css";
import { PALETTES } from "./palette";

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
  const [light, dark] = css
    .split('[data-theme="dark"] {')
    .map((block) =>
      Object.fromEntries(
        [...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [
          name,
          value!.replace(/\s+/g, " ").trim(),
        ]),
      ),
    );
  it("has the same colours as the style sheet", () => {
    expect(PALETTES.light).toEqual(light);
    expect(PALETTES.dark).toEqual({ ...light, ...dark });
  });
});
