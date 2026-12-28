/**
 * How a receipt comes out of the printer. The paper and the sound follow the same plan, made
 * from what is written on it: each row is one push of the motor, and the QR code a long one.
 * What says "worklet" also runs on the thread that draws, on a phone.
 */
import type { Layout } from "@shared/invoice/layout";

/** One push of the motor. How much paper is out, as a part of all of it, and seconds. */
export type Feed = { from: number; to: number; start: number; end: number; graphic: boolean };
export type PrintRun = {
  feeds: readonly Feed[];
  /** When the blade falls. */
  cut: number;
  /** When the paper is still. */
  seconds: number;
};

const FIRST = 0.1;
export const LINE_SECONDS = 0.05;
export const GRAPHIC_SECONDS = 0.36;
const PAUSE = 0.026;
/** The room of a normal row, in points. It takes LINE_SECONDS. */
const ROW = 13;
/** Taller than this, it is not text. */
const GRAPHIC = 40;
/** A long receipt feeds several rows in one push, so nobody waits for it. */
const MOST_PUSHES = 26;

type Band = { top: number; bottom: number };

/** Where there is ink, from the top. */
function inkOf(layout: Layout): Band[] {
  const bands = layout.pages[0]!.operations.map((operation): Band => {
    switch (operation.type) {
      case "text":
        return { top: operation.y - operation.size * 0.8, bottom: operation.y + 1 };
      case "line":
        return { top: operation.y, bottom: operation.y + operation.thickness };
      default:
        return { top: operation.y, bottom: operation.y + operation.height };
    }
  });
  bands.sort((one, other) => one.top - other.top);
  const joined: Band[] = [];
  for (const band of bands) {
    const last = joined.at(-1);
    if (last && band.top <= last.bottom) last.bottom = Math.max(last.bottom, band.bottom);
    else joined.push({ ...band });
  }
  return joined;
}

export function planRun(layout: Layout): PrintRun {
  const { height } = layout;
  // The end of the receipt comes out first.
  const bands = inkOf(layout)
    .reverse()
    .map(({ top, bottom }) => ({ from: height - bottom, to: height - top }));
  const together = Math.ceil(bands.length / MOST_PUSHES);
  const feeds: Feed[] = [];
  let time = FIRST;
  let out = 0;
  const feed = (to: number, graphic = false) => {
    if (to <= out) return;
    const effort = Math.min(1.5, Math.max(0.8, Math.sqrt((to - out) / ROW)));
    const seconds = graphic ? GRAPHIC_SECONDS : LINE_SECONDS * effort;
    feeds.push({ from: out / height, to: to / height, start: time, end: time + seconds, graphic });
    time += seconds + PAUSE;
    out = to;
  };
  let waiting = 0;
  bands.forEach((band, index) => {
    const next = bands[index + 1];
    const after = next ? (band.to + next.from) / 2 : band.to + 3;
    if (band.to - band.from > GRAPHIC) {
      feed(band.from - 2);
      feed(after, true);
      waiting = 0;
    } else if (++waiting === together || !next) {
      feed(after);
      waiting = 0;
    }
  });
  feed(height);
  const cut = time - PAUSE + 0.17;
  return { feeds, cut, seconds: cut + 0.7 };
}

/** The end of the paper curls up, so it is drawn in strips. The rest is one flat piece. */
const STRIP = 6.5;
export const STRIPS = 26;
export const TORN_HEIGHT = 8;
export const TIP_HEIGHT = STRIP * STRIPS + TORN_HEIGHT;
/** How far the eye is, in pixels, and how far below the mouth it looks. */
const EYE = 1000;
const GAZE = 130;

/** Where a strip is, as its place from the mouth and how much bigger it looks. */
export type StripPlace = { y: number; scaleX: number; scaleY: number };
export type Frame = {
  /** Of the flat piece, whose own place is all the way out. */
  body: number;
  strips: StripPlace[];
  /** How high above the desk the end is, and where. In pixels. */
  lift: number;
  end: number;
  /** After the cut it drops a little and swings, in pixels and radians. */
  drop: number;
  turn: number;
  /** How dark the bend at the mouth is, from 0 to 1, and the shade of the lip. */
  bend: number;
  shade: number;
  /** The printer: how it shakes, its blade and its two lights. */
  shake: number;
  blade: number;
  glint: number;
  busy: number;
  done: number;
};

const clamp = (value: number) => {
  "worklet";
  return Math.min(1, Math.max(0, value));
};
const between = (time: number, from: number, to: number) => {
  "worklet";
  return clamp((time - from) / (to - from));
};
const smooth = (part: number) => {
  "worklet";
  return part * part * (3 - 2 * part);
};
/** A knock that dies out: some swings a second, gone soon after `fade` seconds. */
const knock = (time: number, swings: number, fade: number) => {
  "worklet";
  return time <= 0 ? 0 : Math.exp(-time / fade) * Math.sin(2 * Math.PI * swings * time);
};

/** How much paper is out, from 0 to 1. */
export function paperOut({ feeds }: PrintRun, time: number): number {
  "worklet";
  let out = 0;
  for (const feed of feeds) {
    if (time <= feed.start) break;
    const part = between(time, feed.start, feed.end);
    out = feed.from + (feed.to - feed.from) * (feed.graphic ? part : smooth(part));
  }
  return out;
}

/** Everything that moves, for a paper of this many pixels. */
export function frameAt(run: PrintRun, height: number, time: number): Frame {
  "worklet";
  const { feeds, cut } = run;
  const part = paperOut(run, time);
  const out = part * height;
  const after = time - cut;
  const rest = 1 - smooth(between(after, 0.02, 0.55));

  // Every push shakes the end of the paper and the printer.
  let waves = 0;
  let sway = 0;
  let shake = knock(after, 13, 0.05) * 3.2;
  let side = 1;
  for (const { from, to, start, graphic } of feeds) {
    if (time <= start) break;
    const force = Math.min(1, ((to - from) * height) / 20) * (graphic ? 0.5 : 1);
    waves += knock(time - start, 8, 0.1) * 0.1 * force;
    sway += knock(time - start, 11, 0.05) * 0.1 * force * side;
    shake += knock(time - start, 24, 0.03) * 0.55;
    side = -side;
  }

  // It was in a roll, so its end curls towards the eye, less as there is more paper out.
  const curl =
    (1.25 - 0.83 * smooth(between(time, 0, cut)) + waves) * rest + knock(after, 3.4, 0.16) * 0.2;
  const strips: StripPlace[] = [];
  let left = TIP_HEIGHT;
  let y = out - TIP_HEIGHT;
  let z = 0;
  let seenY = y;
  let seenScale = 1;
  for (let index = 0; index <= STRIPS; index++) {
    const size = index === STRIPS ? TORN_HEIGHT : STRIP;
    // What is still inside of the printer is flat.
    const free = Math.min(size, Math.max(0, out - left + size));
    const angle = curl * Math.exp(-(left - size / 2) / 62);
    y += size - free + Math.cos(angle) * free;
    z = Math.max(0, z + Math.sin(angle) * free);
    left -= size;
    const scale = EYE / (EYE - z);
    const nextY = GAZE + (y - GAZE) * scale;
    strips.push({ y: seenY, scaleX: (seenScale + scale) / 2, scaleY: (nextY - seenY) / size });
    seenY = nextY;
    seenScale = scale;
  }

  const printing = time > 0 && time < cut;
  const blinks = Math.sin(time * 2 * Math.PI * 6) > -0.2 ? 1 : 0.25;
  const blade = between(after, -0.05, 0.09);
  return {
    body: out - height,
    strips,
    lift: z,
    end: seenY,
    drop: after > 0 ? 4 * (1 - Math.exp(-after / 0.035)) + knock(after, 9, 0.07) * 2.2 : 0,
    turn: sway * 0.012 + knock(after, 2.6, 0.2) * 0.016,
    bend: rest * between(out, 120, 200),
    shade: between(out, 0, 24),
    shake,
    blade: Math.sin(blade * Math.PI) * 2.6,
    glint: between(after, -0.06, 0.12),
    busy: printing ? blinks : 0,
    done: between(after, 0.05, 0.2),
  };
}
