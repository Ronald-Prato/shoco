import { ConvexError } from "convex/values";
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { APP_ERROR_CODES, type AppErrorCode } from "@shared/errors";
import type { DocumentLanguage } from "@shared/invoice/model";
import { announceLanguage, deviceLanguage } from "@/lib/device";
import { readPreference, writePreference } from "@/lib/storage";
import { en } from "./en";
import { es } from "./es";
import { pap } from "./pap";

/** The languages of the app, each by its own name. */
export const LANGUAGES = { en: "English", es: "Español", pap: "Papiamento" } as const;
export type Locale = keyof typeof LANGUAGES;
export type Dictionary = typeof en;

const DICTIONARIES: Record<Locale, Dictionary> = { en, es, pap };
const PREFERENCE = "shoco.locale";

type I18n = { t: Dictionary; locale: Locale; setLocale: (locale: Locale) => void };
const I18nContext = createContext<I18n | null>(null);

function initialLocale(): Locale {
  const known = (code?: string | null): code is Locale => !!code && Object.hasOwn(LANGUAGES, code);
  const saved = readPreference(PREFERENCE);
  if (known(saved)) return saved;
  const device = deviceLanguage();
  return known(device) ? device : "en";
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  useEffect(() => announceLanguage(locale), [locale]);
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

/**
 * What receipts and invoices are written in for somebody who reads the app in this language.
 * Never Spanish: the law asks for Dutch, Papiamento or English.
 */
export const documentLanguage = (locale: Locale): DocumentLanguage =>
  locale === "es" ? "en" : locale;

/** What the backend said that was wrong, if it is one of its errors. */
export function appErrorCode(error: unknown): AppErrorCode | undefined {
  if (!(error instanceof ConvexError)) return undefined;
  const { code } = (error.data ?? {}) as { code?: string };
  return APP_ERROR_CODES.find((candidate) => candidate === code);
}

/** What to tell the person about anything thrown by the backend. Null if it was not expected. */
export function errorText(error: unknown, t: Dictionary): string | null {
  const known = appErrorCode(error);
  if (!known) return null;
  const { detail = "" } = (error as ConvexError<{ detail?: string }>).data;
  const field = known === "invalidInput" && (t.fields as Partial<Record<string, string>>)[detail];
  return field ? t.invalidField(field) : t.errors[known];
}
