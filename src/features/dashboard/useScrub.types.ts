export type ScrubOptions = {
  label: string;
  count: number;
  /** What is read while nothing is chosen. */
  rest: number;
  /** The mark under a place of the chart, both from 0 to 1. Null if there is none. */
  indexAt: (x: number, y: number) => number | null;
  describe: (index: number) => string;
  /** How far the up and down arrows go, in a chart with rows. */
  row?: number;
};
