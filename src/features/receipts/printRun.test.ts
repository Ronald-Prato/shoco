import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sampleReceipt } from "@shared/receipt/fixture";
import { layoutReceipt } from "@shared/receipt/layout";
import { CUT, GRAPHIC, LINES, RATE } from "./printClips";
import { frameAt, GRAPHIC_SECONDS, paperOut, planRun, STRIPS } from "./printRun";
import { mixTrack, samplesOf, wavOf } from "./printTrack";

const URL = "https://example.com/r/abcdefghijklmnopqrstuvwx";
const receipt = sampleReceipt({ url: URL });
const layout = layoutReceipt(receipt);
const run = planRun(layout);
const long = planRun(
  layoutReceipt({ ...receipt, lines: Array.from({ length: 100 }, () => receipt.lines[0]!) }),
);

describe("the way out of the printer", () => {
  it("pushes the paper out row by row, and the QR code in one go", () => {
    expect(run.feeds.filter(({ graphic }) => graphic)).toHaveLength(1);
    expect(run.feeds.length).toBeGreaterThan(12);
    expect(run.feeds[0]!.from).toBe(0);
    expect(run.feeds.at(-1)!.to).toBe(1);
    run.feeds.slice(1).forEach((feed, index) => {
      const before = run.feeds[index]!;
      expect(feed.from).toBe(before.to);
      expect(feed.start).toBeGreaterThan(before.end);
    });
    expect(run.cut).toBeGreaterThan(run.feeds.at(-1)!.end);
  });

  it("does not make anybody wait for a long receipt", () => {
    expect(run.seconds).toBeLessThan(3.2);
    expect(long.seconds).toBeLessThan(4.5);
  });

  it("never pulls the paper back, and leaves it flat in its place", () => {
    for (const plan of [run, long]) {
      let before = 0;
      for (let time = 0; time < plan.seconds; time += 1 / 60) {
        const out = paperOut(plan, time);
        expect(out).toBeGreaterThanOrEqual(before);
        before = out;
      }
    }
    const height = 477;
    const { strips, body, lift, turn, busy, done } = frameAt(run, height, run.seconds);
    expect(strips).toHaveLength(STRIPS + 1);
    expect(body).toBe(0);
    expect(lift).toBeLessThan(2);
    expect(Math.abs(turn)).toBeLessThan(0.001);
    expect([busy, done]).toEqual([0, 1]);
    for (const { scaleX, scaleY } of strips) {
      expect(scaleX).toBeCloseTo(1, 2);
      expect(scaleY).toBeCloseTo(1, 1);
    }
  });
});

describe("the sound of the printer", () => {
  const file = readFileSync("assets/sounds/printer.wav");
  const clips = samplesOf(new Uint8Array(file).buffer);
  const loudest = (track: Int16Array, from: number, to: number) =>
    track
      .slice(Math.round(from * RATE), Math.round(to * RATE))
      .reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);

  it("has all its pieces", () => {
    expect(clips.length).toBe(CUT[1]);
    expect((GRAPHIC[1] - GRAPHIC[0]) / RATE).toBeGreaterThan(GRAPHIC_SECONDS);
    expect(LINES).toHaveLength(3);
  });

  it("is heard when the paper moves, and the blade when it falls", () => {
    for (const plan of [run, long]) {
      const track = mixTrack(plan, clips);
      expect(track.length / RATE).toBeCloseTo(plan.seconds + 0.2, 2);
      expect(loudest(track, 0, plan.feeds[0]!.start - 0.001)).toBe(0);
      for (const { start, end } of plan.feeds) {
        expect(loudest(track, start, end)).toBeGreaterThan(3000);
      }
      const blow = loudest(track, plan.cut, plan.cut + 0.03);
      expect(blow).toBeGreaterThan(loudest(track, 0, plan.cut - 0.2));
      expect(loudest(track, plan.seconds, plan.seconds + 0.2)).toBeLessThan(300);
    }
  });

  it("makes a file that reads the same", () => {
    const track = mixTrack(run, clips);
    expect(samplesOf(wavOf(track).buffer as ArrayBuffer)).toEqual(track);
  });
});
