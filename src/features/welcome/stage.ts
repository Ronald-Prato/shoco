/** Where the photo of a step goes. It is always whole: what changes is its size and its place. */

export type Place = { left: number; top: number; width: number; height: number };

/** The bar with the logo, over the photo. */
export const BAR = 60;
/** Between the photo and the question under it. */
export const UNDER = 24;
/**
 * With less than this it goes into the bar while somebody types. Without the keyboard, it stays
 * this tall and the questions scroll.
 */
const LEAST = 112;
/** A phone on its side has no room for it either. */
const SHORT = 480;
const TALLEST = 300;
/** In the bar. */
const SMALL = 44;
/** Between the photo and the edges of the screen. */
const EDGE = 16;
/** After the logo, on a short screen that is wide enough for what else is in the bar. */
const AFTER_LOGO = 132;
export const ROOMY = 520;

/** `aspect` is its width for each unit of height. As big as fits, in the middle. */
function inside(box: Place, aspect: number): Place {
  const height = Math.round(Math.min(box.height, box.width / aspect));
  const width = Math.round(height * aspect);
  return {
    left: Math.round(box.left + (box.width - width) / 2),
    top: Math.round(box.top + (box.height - height) / 2),
    width,
    height,
  };
}

/**
 * On a phone. `height` is what the keyboard leaves in sight, and `needed` what the questions and
 * the buttons take of it.
 */
export function photoAbove(
  {
    width,
    height,
    needed,
    typing,
  }: { width: number; height: number; needed: number; typing: boolean },
  aspect: number,
): { place: Place; taken: number; small: boolean } {
  const room = height - BAR - UNDER - needed;
  if (room < LEAST && (typing || height < SHORT)) {
    const wide = Math.round(SMALL * Math.max(1, aspect));
    const left = width < ROOMY ? width - EDGE - wide : AFTER_LOGO;
    const place = { left, top: (BAR - SMALL) / 2, width: wide, height: SMALL };
    return { place, taken: BAR, small: true };
  }
  const tall = Math.round(Math.max(LEAST, Math.min(room, TALLEST, height * 0.36)));
  const place = inside({ left: EDGE, top: BAR, width: width - 2 * EDGE, height: tall }, aspect);
  // A wide one fills the width before it is that tall, and the question goes up.
  return { place: { ...place, top: BAR }, taken: BAR + place.height + UNDER, small: false };
}

/** Beside the questions, on a wide screen. */
export function photoBeside(
  { width, height }: { width: number; height: number },
  aspect: number,
): Place {
  const edge = Math.round(width * 0.08);
  const tall = Math.max(LEAST, Math.min(560, height - 2 * (BAR + UNDER)));
  const box = { left: edge, top: (height - tall) / 2, width: width - 2 * edge, height: tall };
  return inside(box, aspect);
}
