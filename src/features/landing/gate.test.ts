import { describe, expect, it } from "vitest";
import { COMES_SECONDS, gateAt, gateOn, OPENS_SECONDS } from "./gate";

const phones = [
  gateOn(360, 640, 24, 48),
  gateOn(360, 780, 28, 16),
  gateOn(412, 915, 40, 24),
  gateOn(800, 1280, 24, 24),
];

describe("the way in on a phone", () => {
  it.each(phones)("starts as the opening ends: only the logo, on the night ($height)", (gate) => {
    const { frame, night, rim, logo, coloured, white, hint, button } = gateAt(gate, 0, 0);
    expect(frame).toEqual({ left: 0, top: 0, width: gate.width, height: gate.height, radius: 0 });
    expect(night.opacity).toBe(1);
    expect(logo.y).toBeCloseTo(0);
    expect([logo.scaleX, logo.scaleY]).toEqual([1, 1]);
    expect(rim.opacity).toBe(0);
    expect([coloured, white, hint, button].map(({ opacity }) => opacity)).toEqual([1, 0, 0, 0]);
  });

  it.each(phones)("waits with the photo all over the screen ($height)", (gate) => {
    const { frame, night, hint, white, coloured, button } = gateAt(gate, COMES_SECONDS, 0);
    expect(frame.width).toBe(gate.width);
    expect(frame.height).toBe(gate.height);
    expect(night.opacity).toBeGreaterThan(0.3);
    expect([hint, white, coloured, button].map(({ opacity }) => opacity)).toEqual([1, 1, 0, 0]);
  });

  it.each(phones)("ends in a frame with round ends, and all of it is inside ($height)", (gate) => {
    const scene = gateAt(gate, COMES_SECONDS, OPENS_SECONDS);
    const { frame, night, hint, ripple, button, logo } = scene;
    expect(frame.radius).toBeCloseTo(Math.min(frame.width, frame.height) / 2);
    expect(frame.top).toBeCloseTo(gate.above);
    expect(gate.height - frame.top - frame.height).toBeCloseTo(gate.below);
    expect([night, hint, ripple, button].map(({ opacity }) => opacity)).toEqual([0, 0, 0, 1]);

    /** Half of the frame at a height: it gets narrow at both ends. */
    const half = (y: number) => {
      const straight = Math.min(
        Math.max(y, frame.top + frame.radius),
        frame.top + frame.height - frame.radius,
      );
      return Math.sqrt(Math.max(0, frame.radius ** 2 - (y - straight) ** 2));
    };
    const brow = gate.top + 16 * gate.unit + logo.y! + (9.2 - 16) * gate.unit * logo.scaleY!;
    expect(half(brow)).toBeGreaterThan(11.5 * gate.unit * logo.scaleX! + 8);
    expect(half(gate.height - gate.button.bottom)).toBeGreaterThan(gate.button.width / 2 + 8);
  });

  it("never jumps", () => {
    const gate = phones[1]!;
    const moments = Array.from({ length: 60 * OPENS_SECONDS }, (_, frame) => frame / 60);
    let before = gateAt(gate, COMES_SECONDS, 0);
    for (const moment of moments) {
      const now = gateAt(gate, COMES_SECONDS, moment);
      expect(Math.abs(now.frame.top - before.frame.top)).toBeLessThan(gate.above / 5);
      expect(Math.abs(now.frame.radius - before.frame.radius)).toBeLessThan(gate.width / 8);
      before = now;
    }
  });
});
