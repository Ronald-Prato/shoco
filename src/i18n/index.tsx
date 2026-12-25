import { ConvexError } from "convex/values";
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { APP_ERROR_CODES, type AppErrorCode } from "@shared/errors";
import { readPreference, writePreference } from "@/lib/storage";
import { en } from "./en";
import { es } from "./es";

export type Locale = "en" | "es";
export type Dictionary = typeof en;

const DICTIONARIES: Record<Locale, Dictionary> = { en, es };
const PREFERENCE = "shoco.locale";

type I18n = { t: Dictionary; locale: Locale; setLocale: (locale: Locale) => void };
const I18nContext = createContext<I18n | null>(null);

function initialLocale(): Locale {
  const saved = readPreference(PREFERENCE);
  if (saved === "en" || saved === "es") return saved;
  return globalThis.navigator?.language?.startsWith("es") ? "es" : "en";
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  // Screen readers and the browser's own translation read this.
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  const value = useMemo<I18n>(
    () => ({
      t: DICTIONARIES[locale],
      locale,
      setLocale: (next) => {
        writePreference(PREFERENCE, next);
        setLocale(next);
      },
    }),
    [locale],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n needs an I18nProvider");
  return value;
}

/** What to tell the person about anything thrown by the backend. Null if it was not expected. */
export function errorText(error: unknown, t: Dictionary): string | null {
  if (!(error instanceof ConvexError)) return null;
  const { code, detail = "" } = (error.data ?? {}) as { code?: string; detail?: string };
  const known: AppErrorCode | undefined = APP_ERROR_CODES.find((candidate) => candidate === code);
  if (!known) return null;
  const field = known === "invalidInput" && (t.fields as Partial<Record<string, string>>)[detail];
  return field ? t.invalidField(field) : t.errors[known];
}
