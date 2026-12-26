import { writePreference } from "./storage";

export const THEMES = ["light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

/** Also read by public/theme.js, which applies it before the first paint. */
const PREFERENCE = "shoco.theme";

/** The page itself is what remembers it: colors.css follows this attribute. */
export const currentTheme = (): Theme =>
  document.documentElement.dataset.theme === "dark" ? "dark" : "light";

export function chooseTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  writePreference(PREFERENCE, theme);
  paintBrowserBar();
}

/** The bar of the browser around the page takes its colour. */
export function paintBrowserBar(): void {
  const surface = getComputedStyle(document.documentElement).getPropertyValue("--surface").trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", surface);
}
