import { StatusBar } from "expo-status-bar";
import { setBackgroundColorAsync } from "expo-system-ui";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { Keyboard, KeyboardAvoidingView, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/lib/appearance.native";
import { ScopeContext, scopeOf } from "./scope.native";
import { TAB_BAR } from "./theme";

/** Below the floating menu, and at least this much without the bar of the system. */
const LEAST = 12;

export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => setOpen(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

/** On a page that starts with the night of the dashboard. */
export function NightStatusBar() {
  return <StatusBar style="light" />;
}

/** The colours of the chosen theme and the measures of this phone, for every style inside. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const typing = useKeyboardOpen();
  const bottom = Math.max(LEAST, insets.bottom);
  const scope = useMemo(
    () =>
      scopeOf(theme, {
        "safe-top": insets.top,
        // The menu hides while somebody types, and the keyboard covers the bar of the system.
        "tab-bottom": typing ? LEAST : bottom,
        "tab-clearance": typing ? LEAST : TAB_BAR.height + LEAST + bottom,
      }),
    [theme, insets.top, bottom, typing],
  );
  const surface = String(scope.values.surface);
  // Behind the app, where it shows when the keyboard comes and goes.
  useEffect(() => void setBackgroundColorAsync(surface), [surface]);
  return (
    <ScopeContext value={scope}>
      <StatusBar style={theme === "dark" ? "light" : "dark"} />
      <KeyboardAvoidingView
        behavior="padding"
        style={[StyleSheet.absoluteFill, { backgroundColor: surface }]}
      >
        {children}
      </KeyboardAvoidingView>
    </ScopeContext>
  );
}
