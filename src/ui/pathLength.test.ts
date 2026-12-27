import { expect, it } from "vitest";
import { arc, curve } from "@/features/dashboard/plot";
import { pathLength } from "./pathLength";

it("measures straight lines", () => {
  expect(pathLength("M0 0L3 4L3 14")).toBe(15);
  const straight = [0, 50, 100].map((x) => ({ x, y: x }));
  expect(pathLength(curve(straight))).toBeCloseTo(Math.hypot(100, 100), 3);
});

it("measures part of a ring, and all of it", () => {
  for (const turn of [0.1, 0.5, 0.75]) {
    expect(pathLength(arc(98, 84, 0.2, 0.2 + turn))).toBeCloseTo(turn * 2 * Math.PI * 84, 1);
  }
  expect(pathLength(arc(98, 84, 0, 1))).toBeCloseTo(2 * Math.PI * 84, 0);
});
