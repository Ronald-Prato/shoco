import { type FontFamily, unprintable } from "@shared/invoice/text";
import { useI18n } from "@/i18n";

/** Says which characters of a text the PDF cannot print, in one font or in any of them. */
export function useTextError(font?: FontFamily) {
  const { t } = useI18n();
  return (text: string) => {
    const found = unprintable(text, font);
    return found.length > 0 ? `${t.findings.unprintable}: ${found.join(" ")}` : undefined;
  };
}
