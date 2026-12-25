import { type Locale, useI18n } from "@/i18n";
import { Button } from "@/ui/Button";

const NEXT: Record<Locale, { locale: Locale; name: string }> = {
  en: { locale: "es", name: "Español" },
  es: { locale: "en", name: "English" },
};

/** With two languages, one button naming the other is all it takes. */
export function LanguageSwitch() {
  const { locale, setLocale } = useI18n();
  const next = NEXT[locale];
  return (
    <Button
      small
      kind="ghost"
      icon="languages"
      label={next.name}
      onPress={() => setLocale(next.locale)}
    />
  );
}
