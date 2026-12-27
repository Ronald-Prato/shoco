/** How long a line is, to draw it little by little. For the commands that plot.ts writes. */

const PIECES = 12;

export function pathLength(path: string): number {
  let length = 0;
  let x = 0;
  let y = 0;
  const to = (nextX: number, nextY: number) => {
    length += Math.hypot(nextX - x, nextY - y);
    [x, y] = [nextX, nextY];
  };
  for (const [, command, rest] of path.matchAll(/([MLCA])([^MLCAVHZ]*)/g)) {
    const numbers = (rest!.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(Number);
    const [endX = 0, endY = 0] = numbers.slice(-2);
    if (command === "M") [x, y] = [endX, endY];
    else if (command === "L") to(endX, endY);
    else if (command === "C") {
      const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = numbers;
      const [startX, startY] = [x, y];
      const place = (t: number, a: number, b: number, c: number, d: number) =>
        (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t ** 2 * c + t ** 3 * d;
      for (let piece = 1; piece <= PIECES; piece++) {
        const t = piece / PIECES;
        to(place(t, startX, x1, x2, endX), place(t, startY, y1, y2, endY));
      }
    } else {
      const [radius = 0, , , large] = numbers;
      const half = Math.min(1, Math.hypot(endX - x, endY - y) / 2 / radius);
      const angle = 2 * Math.asin(half);
      length += radius * (large ? 2 * Math.PI - angle : angle);
      [x, y] = [endX, endY];
    }
  }
  return length;
}
