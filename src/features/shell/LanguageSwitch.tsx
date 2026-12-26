import { LANGUAGES, type Locale, useI18n } from "@/i18n";
import { Menu } from "@/ui/Menu";

const LOCALES = Object.keys(LANGUAGES) as Locale[];

/** The button names the language in use, and opens the others. */
export function LanguageSwitch() {
  const { t, locale, setLocale } = useI18n();
  return (
    <Menu
      label={t.common.language}
      trigger={{ icon: "languages", label: LANGUAGES[locale] }}
      items={LOCALES.map((option) => ({
        label: LANGUAGES[option],
        selected: option === locale,
        onPress: () => setLocale(option),
      }))}
    />
  );
}
