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
  scrim: "rgba(19, 33, 30, 0.45)",
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
export const radius = { sm: 6, md: 10, lg: 16, pill: 999 } as const;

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
/** Controls are at least this tall, so they are easy to tap. */
export const CONTROL_HEIGHT = 44;
