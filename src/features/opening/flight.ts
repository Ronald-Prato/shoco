/**
 * The opening of the app: the sun comes up, a bird crosses it and lands, and it is the brow of the
 * owl. The sun breaks into its eyes. All of it is worked out here for any moment, on the beat of
 * 150 to the minute. What says "worklet" runs on the thread that draws.
 */
import type { Pose } from "@/ui/motion";

/** Moments are counted in sixtieths of a second. */
const BEAT = 24;
const HALF = BEAT / 2;
/** The screen of the system is still leaving. */
const LEAD = 5;
const LANDS = 3 * BEAT;
const BEAK = 4 * BEAT;
const LAST = 5.5 * BEAT;
const LEAVES = 154;
const GONE = 168;
/** It is the logo and nothing moves: a page can take over. */
const RESTS = 146;
export const RESTS_SECONDS = (LEAD + RESTS) / 60;
export const OPENING_SECONDS = (LEAD + GONE) / 60;

/** The logo, in the 32 × 32 of ui/Logo.tsx. */
export const EYES = [
  { x: 10.6, y: 15, pupilX: 11.4, pupilY: 15.4 },
  { x: 21.4, y: 15, pupilX: 20.6, pupilY: 15.4 },
] as const;
const EYE = 5.6;
export const PUPIL = 2.5;
/** Where the eyes stand, when they are squashed, and what the bird turns around. */
export const GROUND = 20.6;
export const PIVOT = { x: 16, y: 11 };

/** Where the logo rests on a screen, in pixels. */
export type Place = {
  height: number;
  /** One unit of the logo. */
  unit: number;
  left: number;
  top: number;
  /** The radius of the sun. */
  sun: number;
};

/** On a tablet it does not grow with the screen. */
export function placeOn(width: number, height: number): Place {
  const across = Math.min(width, (height * 9) / 16, 480);
  const unit = across * 0.01763;
  return {
    height,
    unit,
    left: width / 2 - 16 * unit,
    top: height / 2 - 20.33 * unit,
    sun: across / 3,
  };
}

export const mix = (from: number, to: number, part: number) => {
  "worklet";
  return from + (to - from) * part;
};
export const part = (now: number, from: number, to: number) => {
  "worklet";
  return Math.min(1, Math.max(0, (now - from) / (to - from)));
};

/** The curve of CSS with the same four numbers. */
const bezier = (x: number, ax: number, ay: number, bx: number, by: number) => {
  "worklet";
  if (x <= 0 || x >= 1) return x <= 0 ? 0 : 1;
  let low = 0;
  let high = 1;
  let t = x;
  for (let step = 0; step < 16; step++) {
    const at = 3 * ax * t * (1 - t) ** 2 + 3 * bx * t * t * (1 - t) + t ** 3;
    if (at < x) low = t;
    else high = t;
    t = (low + high) / 2;
  }
  return 3 * ay * t * (1 - t) ** 2 + 3 * by * t * t * (1 - t) + t ** 3;
};
export const arriving = (x: number) => {
  "worklet";
  return bezier(x, 0.16, 1, 0.3, 1);
};
const falling = (x: number) => {
  "worklet";
  return bezier(x, 0.7, 0, 0.95, 0.45);
};
export const soft = (x: number) => {
  "worklet";
  return bezier(x, 0.7, 0, 0.2, 1);
};
const popping = (x: number) => {
  "worklet";
  return bezier(x, 0.3, 1.9, 0.5, 1);
};
/** A knock: all of it at once, and a swing that dies out. */
const knock = (after: number, fade = 5, swing = 14) => {
  "worklet";
  return after < 0 ? 0 : Math.exp(-after / fade) * Math.cos((after / swing) * Math.PI * 2);
};
/** Through four points, for the way of the bird. */
const way = (a: number, b: number, c: number, d: number, t: number) => {
  "worklet";
  return a * (1 - t) ** 3 + 3 * b * t * (1 - t) ** 2 + 3 * c * t * t * (1 - t) + d * t ** 3;
};

/** How far the tips, the middle and the body are below their place on the logo. */
type Wings = { tip: number; elbow: number; body: number };

/** The brow of the logo, which is also the bird. */
export function wingsPath({ tip, elbow, body }: Wings): string {
  "worklet";
  const end = 9.2 + tip;
  const under = 11.3 + elbow + body / 2;
  const over = 9.8 + elbow + body / 2;
  return (
    `M4.5 ${end}Q10.25 ${under} 16 ${13.4 + body}Q21.75 ${under} 27.5 ${end}` +
    `Q21.75 ${over} 16 ${10.4 + body}Q10.25 ${over} 4.5 ${end}Z`
  );
}

function wingsAt(now: number): Wings {
  "worklet";
  if (now >= LAST - 7) {
    // The last beat of the wings says goodbye.
    const up = arriving(part(now, LAST - 7, LAST)) - falling(part(now, LAST, LAST + 5));
    return { tip: 0.8 * knock(now - LAST - 5, 4, 12) - 2 * up, elbow: -0.5 * up, body: 0.15 * up };
  }
  if (now >= LANDS) {
    const hit = knock(now - LANDS);
    return { tip: -2.4 * hit, elbow: -1.6 * hit, body: 0.5 * hit };
  }
  // Quick beats, and in front of the sun a wide one, twice as long. The tips come later.
  const beat = (late: number) => {
    const time = now - late;
    const turns = time < 3 * HALF ? time / HALF : (time - 3 * HALF) / BEAT;
    return Math.cos(turns * Math.PI * 2);
  };
  const landing = soft(part(now, LANDS - 9, LANDS));
  const flying = 1 - landing;
  return {
    tip: flying * 3.6 * beat(1.6) - 2.4 * landing,
    elbow: flying * 1.3 * beat(0) - 1.6 * landing,
    body: -flying * 0.8 * beat(0),
  };
}

export type Flight = {
  all: Pose;
  glow: Pose;
  /** Both eyes together. */
  sun: Pose;
  eyes: Pose[];
  /** The light on the sun, which an eye does not have. */
  shine: Pose;
  /** The part of the sun where the shadow falls, and the shadow in it. */
  disc: Pose;
  shadow: Pose;
  pupils: Pose[];
  /** The bird is drawn large while it flies, and in its own size from when it lands. */
  bird: Pose;
  brow: Pose;
  wings: string;
  beak: Pose;
  letters: Pose[];
};

/** How much larger than the brow the bird is drawn while it flies. */
export const CLOSE = 2.4;

/** Everything in its place at one moment. `sun` in pixels is how large the discs are drawn. */
export function flightAt({ height, unit, top, sun }: Place, seconds: number): Flight {
  "worklet";
  const now = Math.max(0, seconds * 60 - LEAD);
  const rise = arriving(part(now, 0, BEAT + 4));
  const split = falling(part(now, LANDS - 11, LANDS));
  const whole = 1 - split;
  const hit = knock(now - LANDS);
  let pulse = 0;
  for (const wing of [2, 3, 5]) pulse += 0.045 * Math.max(0, knock(now - wing * HALF, 4, 18));

  const size = mix(1, (EYE * unit) / sun, split) * (1 + pulse * whole);
  const below = mix(height - top - 15 * unit + sun * 1.05, 0, rise);

  const t = mix(part(now, HALF - 6, LANDS), soft(part(now, HALF - 6, LANDS)), 0.35);
  const x = way(-34, -6, 17, 0, t) * unit;
  const y = way(27, 22, -8, 0, t) * unit;
  const near = mix(way(0.3, 0.5, 5.2, 1, t), 1, arriving(part(t, 0.94, 1)));
  const turn = (way(-26, -20, 18, 0, t) * Math.PI) / 180;
  const landed = now >= LANDS;
  const shown = part(now, HALF - 6, HALF + 2);

  const leaving = part(now, LEAVES, GONE);
  const look = 1 - arriving(part(now, LANDS + 14, LANDS + 22));
  const grown = popping(part(now, BEAK - 5, BEAK + 5));
  const gone = 1 - arriving(part(now, LANDS - 6, LANDS + 26));

  return {
    all: {
      opacity: 1 - leaving * leaving * (3 - 2 * leaving),
    },
    glow: { y: below, opacity: rise * gone * Math.min(1, 0.75 + pulse * 4) },
    sun: { y: below, scaleX: 1 + 0.1 * hit, scaleY: 1 - 0.14 * hit },
    eyes: EYES.map((eye) => ({ x: (eye.x - 16) * unit * split, scaleX: size, scaleY: size })),
    shine: { opacity: whole },
    disc: { opacity: 0.55 * whole * shown, scaleX: size, scaleY: size },
    // It moves with the sun and grows with it, and both are taken out again.
    shadow: {
      x: (x * 0.86) / size,
      y: (y + 5 * near * unit - below + (PIVOT.y - 15) * unit) / size,
      turn,
      scaleX: (near * 0.94) / (size * CLOSE),
      scaleY: (near * 0.94) / (size * CLOSE),
    },
    pupils: [5, 11].map((late) => {
      const open = popping(part(now, LANDS + late, LANDS + late + 7));
      return { y: -0.8 * look * unit, scaleX: open, scaleY: open };
    }),
    bird: {
      x,
      y,
      turn,
      scaleX: near / CLOSE,
      scaleY: near / CLOSE,
      opacity: landed ? 0 : shown,
    },
    brow: { y: 0.5 * hit * unit, opacity: landed ? 1 : 0 },
    wings: wingsPath(wingsAt(now)),
    beak: {
      y: -1.4 * unit * (1 - arriving(part(now, BEAK - 5, BEAK))),
      scaleX: mix(0.5, 1, Math.min(1, grown)),
      scaleY: grown,
      opacity: grown > 0 ? 1 : 0,
    },
    letters: [0, 1, 2, 3, 4].map((index) => {
      const come = arriving(part(now, BEAK + 1 + index * 3, BEAK + 13 + index * 3));
      // As tall as the window they come up into.
      return { y: 4.9 * unit * (1 - come), opacity: come > 0 ? 1 : 0 };
    }),
  };
}
