import type { ReactNode } from "react";

/** It makes room by itself in a browser, and covers the floating menu. */
export const useKeyboardOpen = () => false;

/** In a browser the style sheets do all of it. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return children;
}
