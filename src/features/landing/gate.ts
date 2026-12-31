/**
 * The way in, on a phone: a photo that fills the screen until somebody touches it. Then it draws
 * back into a frame, the night over it lifts and the button is there. All of it is worked out
 * here for any moment, as in opening/flight.ts, where it starts: the first frame is the last one
 * of the opening. What says "worklet" runs on the thread that draws.
 */
import { arriving, mix, part, type Place, placeOn, soft } from "@/features/opening/flight";
import type { Pose } from "@/ui/motion";

/** How long the photo takes to be there, and then to draw back. */
export const COMES_SECONDS = 1.4;
export const OPENS_SECONDS = 0.95;

/** How dark the photo is while it waits. */
const DUSK = 0.42;
/** The logo over the sky, compared with that of the opening. */
const SMALLER = 0.7;
/** Between the photo and the edge of the screen, at its sides. */
const EDGE = 16;
/** The logo goes from the brow to the foot of the name, in units of ui/Logo.tsx. */
const LOGO = { top: 9.2, bottom: 29.6 };

export type Gate = Place & {
  width: number;
  /** Where the frame ends up, from each side of the screen. */
  above: number;
  below: number;
  button: { width: number; bottom: number };
};

/** `top` and `bottom` are what the system draws over the app. */
export function gateOn(width: number, height: number, top: number, bottom: number): Gate {
  const above = top + height * 0.045;
  const below = bottom + height * 0.032;
  return {
    ...placeOn(width, height),
    width,
    above,
    below,
    button: {
      width: Math.min(300, width - 2 * EDGE - 68),
      bottom: below + (height - above - below) * 0.155,
    },
  };
}

/** Goes a little too far, and comes back. */
const springing = (x: number) => {
  "worklet";
  return x <= 0 || x >= 1
    ? Math.min(1, Math.max(0, x))
    : 1 - Math.exp(-6.5 * x) * Math.cos(7.2 * x) * (1 - x) ** 0.6;
};

export type Scene = {
  frame: { left: number; top: number; width: number; height: number; radius: number };
  /** On the screen, wherever the frame is. */
  photo: Pose;
  night: Pose;
  /** The line around the frame. */
  rim: Pose;
  logo: Pose;
  /** The logo in its colours, and in white. */
  coloured: Pose;
  white: Pose;
  hint: Pose;
  /** What goes out from the finger. */
  ripple: Pose;
  button: Pose;
};

/** `came` and `opened` are the seconds since the photo came and since somebody touched it. */
export function gateAt(gate: Gate, came: number, opened: number): Scene {
  "worklet";
  const { width, height, unit, top, above, below } = gate;
  const come = soft(part(came, 0, 0.8));
  // The corners are round before the frame has gone far.
  const round = soft(part(opened, 0, 0.3));
  const back = springing(part(opened, 0.04, 0.9));
  const lift = soft(part(opened, 0.12, 0.6));
  const press = springing(part(opened, 0.24, 0.95));

  const frame = {
    left: EDGE * back,
    top: above * back,
    width: width - 2 * EDGE * back,
    height: height - (above + below) * back,
    radius: 0,
  };
  frame.radius = (Math.min(frame.width, frame.height) / 2) * round;

  const size = mix(1, SMALLER, come);
  const tall = (LOGO.bottom - LOGO.top) * unit * SMALLER;
  const middle = top + 16 * unit;
  /** Of the middle of its box, so that the brow is this far from the edge of what is around it. */
  const under = (edge: number) =>
    edge + tall / 2 + (16 - (LOGO.top + LOGO.bottom) / 2) * unit * size;
  const waits = under(above + height * 0.005);
  const rests = under(above + (height - above - below) * 0.06);

  const wide = 1.16 - 0.1 * arriving(part(came, 0, COMES_SECONDS)) - 0.05 * back;
  const hint = arriving(part(came, 0.75, 1.15));
  return {
    frame,
    photo: { x: -frame.left, y: -frame.top, scaleX: wide, scaleY: wide },
    night: { opacity: mix(mix(1, DUSK, come), 0, lift) },
    rim: { opacity: part(opened, 0.04, 0.2) },
    logo: {
      y: (mix(waits, rests, back) - middle) * come,
      scaleX: size,
      scaleY: size,
    },
    coloured: { opacity: 1 - part(came, 0.3, 0.6) },
    white: { opacity: part(came, 0.2, 0.5) },
    hint: { opacity: hint * (1 - part(opened, 0, 0.14)), y: 10 * (1 - hint) },
    ripple: {
      opacity: opened > 0 ? 0.5 * (1 - arriving(part(opened, 0, 0.6))) : 0,
      scaleX: mix(0.3, 1, arriving(part(opened, 0, 0.6))),
      scaleY: mix(0.3, 1, arriving(part(opened, 0, 0.6))),
    },
    button: {
      opacity: part(opened, 0.24, 0.42),
      y: 36 * (1 - press),
      scaleX: mix(0.86, 1, press),
      scaleY: mix(0.86, 1, press),
    },
  };
}
