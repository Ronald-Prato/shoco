/** ThemeProvider says what these are worth on each phone. */
export const TAB_BAR = {
  height: 60,
  bottom: "var(--tab-bottom)",
  clearance: "var(--tab-clearance)",
} as const;

/** What the bar of the system covers: apps are drawn under it. */
export const SAFE_TOP: string = "var(--safe-top)";
