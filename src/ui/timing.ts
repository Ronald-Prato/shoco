/** Everything in the app moves on this curve: it starts and ends softly. Also in global.css. */
export const EASE = [0.5, 0, 0.2, 1] as const;
/**
 * In seconds: a touch of colour, something that takes its place, something big that takes another
 * shape, and a chart that is drawn.
 */
export const TIME = { quick: 0.18, move: 0.36, morph: 0.56, draw: 0.9 } as const;
/** Between one thing and the next, when several come in. */
export const BEAT = 0.05;
