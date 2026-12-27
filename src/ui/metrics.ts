/** On phones the menu floats over the page. What scrolls ends, and stops, above it. */
export const TAB_BAR = {
  height: 60,
  bottom: "max(12px, env(safe-area-inset-bottom) - 10px)",
  clearance: "calc(72px + max(12px, env(safe-area-inset-bottom) - 10px))",
} as const;

/** What the bar of the system covers. A browser already keeps the page out of it. */
export const SAFE_TOP: string = "0px";
