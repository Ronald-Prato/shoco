/** Which way a page is being read, from where it is scrolled to. */
export type Reading = {
  down: boolean;
  /** The furthest it got that way. It turns when it comes back enough from there. */
  furthest: number;
};

export const AT_TOP: Reading = { down: false, furthest: 0 };
/** In pixels. A finger that rests on the screen moves less than this. */
const TURN = 12;

/** `end` is as far as the page scrolls. An iPhone goes past both edges and bounces back. */
export function read({ down, furthest }: Reading, position: number, end: number): Reading {
  const at = Math.min(Math.max(position, 0), Math.max(end, 0));
  if (at === 0) return AT_TOP;
  const back = down ? furthest - at : at - furthest;
  if (back > TURN) return { down: !down, furthest: at };
  return { down, furthest: down ? Math.max(furthest, at) : Math.min(furthest, at) };
}
