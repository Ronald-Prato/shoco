import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { flightAt, OPENING_SECONDS, placeOn, wingsPath } from "./flight";

const phone = placeOn(412, 915);
const moments = Array.from({ length: OPENING_SECONDS * 60 }, (_, frame) => frame / 60);
/** All that moves has arrived, and it has not started to leave. */
const RESTS = 2.6;

describe("the opening of the app", () => {
  it("takes less than three seconds", () => {
    expect(OPENING_SECONDS).toBeLessThan(3);
  });

  it("starts as plain as the screen of the system, and ends as plain as the page under it", () => {
    const first = flightAt(phone, 0);
    expect(first.all.opacity).toBe(1);
    expect(first.glow.opacity).toBe(0);
    // Above the lower edge of the screen there is nothing of the sun.
    expect(phone.top + 15 * phone.unit + first.sun.y! - phone.sun).toBeGreaterThan(phone.height);
    for (const hidden of [first.bird, first.brow, first.beak, ...first.letters]) {
      expect(hidden.opacity).toBe(0);
    }
    expect(flightAt(phone, OPENING_SECONDS).all.opacity).toBe(0);
  });

  it("ends as the logo of the app", () => {
    const { sun, eyes, pupils, brow, beak, letters, wings, glow } = flightAt(phone, RESTS);
    const logo = readFileSync(new URL("../../ui/Logo.tsx", import.meta.url), "utf8");
    const radius = Number(/r=\{(5\.\d+)\}/.exec(logo)![1]);
    expect(eyes[0]!.scaleX! * phone.sun).toBeCloseTo(radius * phone.unit, 1);
    expect(eyes[0]!.x! / phone.unit + 16).toBeCloseTo(Number(/cx=\{([\d.]+)\}/.exec(logo)![1]));
    for (const { x = 0, y = 0, scaleX = 1, opacity = 1 } of [
      sun,
      ...pupils,
      brow,
      beak,
      ...letters,
    ]) {
      expect(x).toBeCloseTo(0, 1);
      expect(y).toBeCloseTo(0, 1);
      expect(scaleX).toBeCloseTo(1, 1);
      expect(opacity).toBe(1);
    }
    expect(glow.opacity).toBe(0);
    const numbers = (path: string) => path.match(/[\d.]+/g)!.map(Number);
    const rest = numbers(wingsPath({ tip: 0, elbow: 0, body: 0 }));
    numbers(wings).forEach((value, index) => expect(value).toBeCloseTo(rest[index]!, 1));
  });

  it("never loses the bird, and never jumps", () => {
    let before = flightAt(phone, 0);
    for (const moment of moments) {
      const now = flightAt(phone, moment);
      expect(JSON.stringify(now)).not.toContain("null");
      expect(now.bird.opacity === 0 || now.brow.opacity === 0).toBe(true);
      expect(Math.abs(now.bird.x! - before.bird.x!)).toBeLessThan(40);
      expect(Math.abs(now.bird.y! - before.bird.y!)).toBeLessThan(40);
      before = now;
    }
  });

  it("does not grow with a tablet", () => {
    expect(placeOn(1280, 800).unit).toBeLessThan(placeOn(480, 1000).unit * 1.01);
  });
});
