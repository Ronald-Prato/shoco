/** Design tokens. Screens use these names, never raw values. */
import { StyleSheet } from "react-native";

export const color = {
  surface: "#FFFFFF",
  canvas: "#F3F6F5",
  sunken: "#E9EEEC",
  ink: "#13211E",
  muted: "#586763",
  faint: "#64726E",
  line: "#E1E7E5",
  lineStrong: "#C6D0CD",
  /** Edges of controls. At least 3:1 on white, so everyone can find them. */
  outline: "#84928D",
  sea: "#0B6E69",
  seaSoft: "#E3F1EF",
  sun: "#FFC93C",
  sunSoft: "#FFF4D6",
  sunText: "#7A5200",
  danger: "#B3261E",
  dangerSoft: "#FCEBE9",
  /** The mark of the current page, on the glass of the floating menu. */
  lens: "rgba(19, 33, 30, 0.09)",
  scrim: "rgba(19, 33, 30, 0.45)",

  /** The dashboard: a night above, with glass on it, and a sheet of mist below. */
  night: "#0A1D33",
  nightRaised: "#17395A",
  nightSky:
    "radial-gradient(120% 70% at 85% 0%, #1F5F86 0%, rgba(31, 95, 134, 0) 60%), linear-gradient(168deg, #0D2744 0%, #0A1D33 45%, #12395A 100%)",
  nightMuted: "#A9C1D6",
  nightFaint: "#6F93B3",
  nightUp: "#7FE3B0",
  nightDown: "#FFB4A8",
  glass: "rgba(255, 255, 255, 0.08)",
  glassLine: "rgba(255, 255, 255, 0.14)",
  mist: "#E3EBF4",
  mistCard: "#F7FAFD",
  /** Told apart by people who do not see every colour. Checked as a set: keep them together. */
  chartBlue: "#2F6BE0",
  chartTeal: "#0E9F8E",
  chartAmber: "#F0A400",
  chartGray: "#8596A8",
  /** From a little to a lot. */
  chartRamp: ["#B9D3F5", "#8AB4EE", "#5B92E8", "#2F6BE0", "#1B469E"],
} as const;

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
