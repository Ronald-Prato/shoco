import { describe, expect, it } from "vitest";
import { BAR, photoAbove, photoBeside, type Place } from "./stage";

const SHAPES = [1.35, 0.62, 1, 1.9];

const within = ({ left, top, width, height }: Place, screen: { width: number; height: number }) =>
  left >= 0 && top >= 0 && left + width <= screen.width && top + height <= screen.height;

describe("the photo of a step", () => {
  it("is whole on every phone, with and without the keyboard", () => {
    for (const aspect of SHAPES) {
      for (const width of [320, 360, 412, 800]) {
        for (const height of [250, 420, 560, 640, 780, 915]) {
          for (const needed of [260, 420, 600]) {
            for (const typing of [false, true]) {
              const { place, taken } = photoAbove({ width, height, needed, typing }, aspect);
              expect(within(place, { width, height: taken })).toBe(true);
              expect(place.width / place.height).toBeGreaterThan(0.6);
            }
          }
        }
      }
    }
  });

  it("goes into the bar when the keyboard leaves no room for it", () => {
    const phone = { width: 360, needed: 420 };
    expect(photoAbove({ ...phone, height: 780, typing: false }, 1.53).small).toBe(false);
    for (const height of [470, 600]) {
      const { small, taken } = photoAbove({ ...phone, height, typing: true }, 1.53);
      expect(small).toBe(true);
      expect(taken).toBe(BAR);
    }
    // One question leaves room for both.
    expect(photoAbove({ width: 360, height: 600, needed: 300, typing: true }, 1).small).toBe(false);
  });

  it("stays big on a small phone, where the questions scroll", () => {
    expect(photoAbove({ width: 360, height: 590, needed: 600, typing: false }, 1).small).toBe(
      false,
    );
  });

  it("fits beside the questions", () => {
    for (const aspect of SHAPES) {
      for (const height of [400, 720, 1200]) {
        const panel = { width: 480, height };
        expect(within(photoBeside(panel, aspect), panel)).toBe(true);
      }
    }
  });
});
