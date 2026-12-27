import { describe, expect, it } from "vitest";
import { AT_TOP, read } from "./scrolling";

/** Whether it reads down after each position, on a page that scrolls 1000 pixels. */
function follow(...positions: number[]) {
  let reading = AT_TOP;
  return positions.map((position) => (reading = read(reading, position, 1000)).down);
}

describe("read", () => {
  it("follows the page down and up", () => {
    expect(follow(5, 40, 300, 290, 250, 240)).toEqual([false, true, true, true, false, false]);
  });
  it("adds up a slow scroll", () => {
    expect(follow(5, 10, 15, 10, 5)).toEqual([false, false, true, true, true]);
    expect(follow(100, 95, 90, 85)).toEqual([true, true, true, false]);
  });
  it("ignores a finger that trembles", () => {
    expect(follow(100, 94, 100, 92, 101, 95)).toEqual(Array(6).fill(true));
  });
  it("is up at the top, however little it took", () => {
    expect(follow(13, 0)).toEqual([true, false]);
  });
  it("does not take the bounce at either edge for a turn", () => {
    expect(follow(990, 1080, 1040, 1000)).toEqual(Array(4).fill(true));
    expect(follow(-80, -40, 0)).toEqual(Array(3).fill(false));
  });
});
