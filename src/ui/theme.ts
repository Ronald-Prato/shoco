/** Design tokens. Screens use these names, never raw values. */
import { StyleSheet } from "react-native";

/**
 * Their values, for the light and the dark theme, are in colors.css. Each one has one job:
 * the night is the frame, the sun is the main action, the accent is what can be pressed or is
 * chosen, and green and red only say how something is going.
 */
export const color = {
  /** Cards and controls, on the canvas. */
  surface: "var(--surface)",
  /** The sheet under the night of a page. */
  canvas: "var(--canvas)",
  /** A quiet fill on a card: the row under the pointer, a state that asks for nothing. */
  tint: "var(--tint)",
  /** The track of a choice. */
  sunken: "var(--sunken)",
  /** Above the page: dialogs and menus. */
  raised: "var(--raised)",
  /** What is chosen, on a sunken track. */
  thumb: "var(--thumb)",
  onThumb: "var(--on-thumb)",
  ink: "var(--ink)",
  inkHover: "var(--ink-hover)",
  onInk: "var(--on-ink)",
  muted: "var(--muted)",
  faint: "var(--faint)",
  line: "var(--line)",
  lineStrong: "var(--line-strong)",
  /** Edges of controls. At least 3:1 on the surface, so everyone can find them. */
  outline: "var(--outline)",
  /** Links, the focus and what is chosen. */
  accent: "var(--accent)",
  accentSoft: "var(--accent-soft)",
  /** Something went well. Never as a decoration. */
  good: "var(--good)",
  goodSoft: "var(--good-soft)",
  /** The one action that matters most on a page. */
  sun: "var(--sun)",
  sunHover: "var(--sun-hover)",
  onSun: "var(--on-sun)",
  sunSoft: "var(--sun-soft)",
  sunText: "var(--sun-text)",
  danger: "var(--danger)",
  dangerHover: "var(--danger-hover)",
  dangerSoft: "var(--danger-soft)",
  /** Dark in both themes: messages, the mark of the brand and the bar for the voice. */
  panel: "var(--panel)",
  panelHover: "var(--panel-hover)",
  panelLine: "var(--panel-line)",
  panelMuted: "var(--panel-muted)",
  /** On a panel, the night or any other colour that is dark in both themes. */
  onDark: "var(--on-dark)",
  /** The mark of the current page, on the glass of the floating menu. */
  lens: "var(--lens)",
  scrim: "var(--scrim)",
  /** In shadows. */
  shade: "var(--shade)",
  shadeStrong: "var(--shade-strong)",

  /** The top of every page, and the bottom of a task. */
  night: "var(--night)",
  nightRaised: "var(--night-raised)",
  /** A light in its corner. */
  nightGlow: "var(--night-glow)",
  /** The one of the dashboard, which is taller. */
  nightSky: "var(--night-sky)",
  nightMuted: "var(--night-muted)",
  nightFaint: "var(--night-faint)",
  nightUp: "var(--night-up)",
  nightDown: "var(--night-down)",
  glass: "var(--glass)",
  glassLine: "var(--glass-line)",
  /** The light on the upper edge of a card. */
  cardShine: "var(--card-shine)",
  /** Between the night of the dashboard and its sheet. */
  foldEdge: "var(--fold-edge)",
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
/** For a View that is a night in both themes. What is in it takes the colours that fit there. */
export const onNight = { dataSet: { theme: "night" } } as object;

/** How far something is above the page. */
export const shadow = {
  thumb: `0 1px 3px ${color.shadeStrong}`,
  card: `inset 0 1px 0 ${color.cardShine}, 0 1px 2px ${color.shade}, 0 10px 28px ${color.shade}`,
  floating: `0 2px 6px ${color.shade}, 0 16px 40px ${color.shadeStrong}`,
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
export const radius = { sm: 8, md: 12, lg: 20, xl: 24, pill: 999 } as const;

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
  display: { fontFamily: font.bold, fontSize: 42, lineHeight: 48, letterSpacing: -1.2 },
  title: { fontFamily: font.bold, fontSize: 28, lineHeight: 34, letterSpacing: -0.7 },
  heading: { fontFamily: font.bold, fontSize: 17, lineHeight: 24, letterSpacing: -0.1 },
  body: { fontFamily: font.regular, fontSize: 15, lineHeight: 22 },
  strong: { fontFamily: font.medium, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: font.regular, fontSize: 13, lineHeight: 19 },
  label: { fontFamily: font.medium, fontSize: 13, lineHeight: 18 },
});

/** From this width up, the sidebar and two-column layouts appear. */
export const WIDE = 960;
/** Controls are at least this tall, so they are easy to tap. */
export const CONTROL_HEIGHT = 44;

export { SAFE_TOP, TAB_BAR } from "./metrics";
