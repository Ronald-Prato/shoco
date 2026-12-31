import type { ReactNode } from "react";
import { type StyleProp, View, type ViewStyle } from "./primitives";

export { useKeyboardOpen } from "./ThemeProvider.native";

/** ThemeProvider already makes room for the keyboard, for every page. */
export function InSight({
  style,
  children,
}: {
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  return <View style={[{ flex: 1 }, style]}>{children}</View>;
}
