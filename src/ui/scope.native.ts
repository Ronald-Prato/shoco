import { createContext, use } from "react";
import type { StyleProp } from "react-native";
import { type Values, translate } from "./css";
import { NIGHT, PALETTES } from "./palette";

/** Measures of the screen, that styles name like colours. */
export type Metrics = { "tab-bottom": number; "tab-clearance": number; "safe-top": number };

export type Scope = {
  /** What the variables of a style are worth here. */
  values: Values;
  /** The same, for what stays light in the dark theme. */
  light: Values;
  /** On the night of a page. */
  night: Values;
  /** For what opens over everything, wherever its button is. */
  page: Values;
};

export const scopeOf = (theme: "light" | "dark", metrics: Metrics): Scope => {
  const light = { ...PALETTES.light, ...metrics };
  const page = theme === "light" ? light : { ...PALETTES.dark, ...metrics };
  return { values: page, light, night: { ...page, ...NIGHT }, page };
};

/** The default is for what is drawn before the app is there, such as the screen of a crash. */
export const ScopeContext = createContext<Scope>(
  scopeOf("light", { "tab-bottom": 0, "tab-clearance": 0, "safe-top": 0 }),
);

/** Styles are made once, so each one is translated once for each set of values. */
const known = new WeakMap<Values, WeakMap<object, object>>();

/** The style, or the list of styles, as React Native wants it. */
export function themed<Style>(style: StyleProp<Style>, values: Values): StyleProp<Style> {
  if (!style || typeof style !== "object") return style;
  if (Array.isArray(style)) {
    return style.map((part: StyleProp<Style>) => themed(part, values)) as StyleProp<Style>;
  }
  let translated = known.get(values);
  if (!translated) known.set(values, (translated = new WeakMap()));
  let result = translated.get(style);
  if (!result) {
    result = translate(style as Record<string, unknown>, values);
    translated.set(style, result);
  }
  return result as StyleProp<Style>;
}

export const useValues = () => use(ScopeContext).values;
