import { useSyncExternalStore } from "react";
import { Appearance } from "react-native";
import { readPreference, writePreference } from "./storage";

export const THEMES = ["light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

const PREFERENCE = "shoco.theme";

let theme: Theme = readPreference(PREFERENCE) === "dark" ? "dark" : "light";
// For what the system draws: the keyboard and its bars.
Appearance.setColorScheme(theme);
const listeners = new Set<() => void>();

export const currentTheme = (): Theme => theme;

export function chooseTheme(next: Theme): void {
  theme = next;
  writePreference(PREFERENCE, next);
  Appearance.setColorScheme(next);
  for (const listener of listeners) listener();
}

export const useTheme = () =>
  useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  }, currentTheme);

/** ThemeProvider takes care of the bars of the system. */
export function paintBrowserBar(): void {}
