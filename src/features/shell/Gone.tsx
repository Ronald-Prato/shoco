import { useI18n } from "@/i18n";
import { EmptyState } from "@/ui/Feedback";
import { Logo } from "@/ui/Logo";
import { Page } from "@/ui/Page";
import { LanguageSwitch } from "./LanguageSwitch";

/** What a customer sees when the link was turned off. */
export function Gone() {
  const { t } = useI18n();
  const { goneTitle, goneText } = t.publicInvoice;
  return (
    <Page task title={goneTitle} brand={<Logo />} actions={<LanguageSwitch />}>
      <EmptyState icon="link" title={goneText} />
    </Page>
  );
}
