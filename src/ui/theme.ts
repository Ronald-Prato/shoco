/** Design tokens. Screens use these names, never raw values. */
import { StyleSheet } from "react-native";

/** Their values, for the light and the dark theme, are in colors.css. */
export const color = {
  surface: "var(--surface)",
  canvas: "var(--canvas)",
  sunken: "var(--sunken)",
  /** Above the page: dialogs and menus. */
  raised: "var(--raised)",
  /** What is chosen, on a sunken track. */
  thumb: "var(--thumb)",
  ink: "var(--ink)",
  inkHover: "var(--ink-hover)",
  muted: "var(--muted)",
  faint: "var(--faint)",
  line: "var(--line)",
  lineStrong: "var(--line-strong)",
  /** Edges of controls. At least 3:1 on the surface, so everyone can find them. */
  outline: "var(--outline)",
  sea: "var(--sea)",
  seaSoft: "var(--sea-soft)",
  sun: "var(--sun)",
  sunHover: "var(--sun-hover)",
  onSun: "var(--on-sun)",
  sunSoft: "var(--sun-soft)",
  sunText: "var(--sun-text)",
  danger: "var(--danger)",
  dangerHover: "var(--danger-hover)",
  dangerSoft: "var(--danger-soft)",
  /** Dark in both themes: messages, the bar for saving and the one for the voice. */
  panel: "var(--panel)",
  panelHover: "var(--panel-hover)",
  panelLine: "var(--panel-line)",
  panelMuted: "var(--panel-muted)",
  /** On a panel, the night or any other colour that is dark in both themes. */
  onDark: "var(--on-dark)",
  /** The mark of the current page, on the glass of the floating menu. */
  lens: "var(--lens)",
  scrim: "var(--scrim)",

  /** The dashboard: a night above, with glass on it, and a sheet of mist below. */
  night: "var(--night)",
  nightRaised: "var(--night-raised)",
  nightSky: "var(--night-sky)",
  nightMuted: "var(--night-muted)",
  nightFaint: "var(--night-faint)",
  nightUp: "var(--night-up)",
  nightDown: "var(--night-down)",
  glass: "var(--glass)",
  glassLine: "var(--glass-line)",
  mist: "var(--mist)",
  mistCard: "var(--mist-card)",
  /** The light on the upper edge of a card. */
  mistShine: "var(--mist-shine)",
  /** Between the night and the mist. */
  mistEdge: "var(--mist-edge)",
  chartBlue: "var(--chart-blue)",
  chartTeal: "var(--chart-teal)",
  chartAmber: "var(--chart-amber)",
  chartGray: "var(--chart-gray)",
  /** From a little to a lot. */
  chartRamp: [
    "var(--chart-ramp-1)",
    "var(--chart-ramp-2)",
    "var(--chart-ramp-3)",
    "var(--chart-ramp-4)",
    "var(--chart-ramp-5)",
  ],
} as const;

/** For a View whose content keeps the light colours: paper is white in both themes. */
export const alwaysLight = { dataSet: { theme: "light" } } as object;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
export const radius = { sm: 6, md: 10, lg: 16, xl: 24, pill: 999 } as const;

export const font = {
  regular: "Hanken-Regular",
  medium: "Hanken-Medium",
  bold: "Hanken-SemiBold",
  serifRegular: "SourceSerif-Regular",
  serifMedium: "SourceSerif-Medium",
  serifBold: "SourceSerif-SemiBold",
  monoRegular: "JetBrainsMono-Regular",
  monoMedium: "JetBrainsMono-Medium",
  monoBold: "JetBrainsMono-Bold",
} as const;

export const type = StyleSheet.create({
  display: { fontFamily: font.bold, fontSize: 42, lineHeight: 48, letterSpacing: -1 },
  title: { fontFamily: font.bold, fontSize: 26, lineHeight: 32, letterSpacing: -0.5 },
  heading: { fontFamily: font.bold, fontSize: 17, lineHeight: 24, letterSpacing: -0.1 },
  body: { fontFamily: font.regular, fontSize: 15, lineHeight: 22 },
  strong: { fontFamily: font.medium, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: font.regular, fontSize: 13, lineHeight: 19 },
  label: { fontFamily: font.medium, fontSize: 13, lineHeight: 18 },
});

/** From this width up, the sidebar and two-column layouts appear. */
export const WIDE = 960;
/** On phones the menu floats over the page. What scrolls ends, and stops, above it. */
export const TAB_BAR = {
  height: 60,
  bottom: "max(12px, env(safe-area-inset-bottom) - 10px)",
  clearance: "calc(72px + max(12px, env(safe-area-inset-bottom) - 10px))",
} as const;
/** Controls are at least this tall, so they are easy to tap. */
export const CONTROL_HEIGHT = 44;
