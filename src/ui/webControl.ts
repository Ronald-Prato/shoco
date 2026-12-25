import type { CSSProperties } from "react";
import { color, CONTROL_HEIGHT, font, radius, space } from "./theme";

/** Makes browser controls look like the inputs in Field.tsx. Focus styles are in global.css. */
export const control: CSSProperties = {
  boxSizing: "border-box",
  width: "100%",
  height: CONTROL_HEIGHT,
  padding: `0 ${space.md}px`,
  border: `1px solid ${color.lineStrong}`,
  borderRadius: radius.md,
  background: color.surface,
  color: color.ink,
  fontFamily: font.regular,
  fontSize: 16,
};
