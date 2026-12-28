import { useI18n } from "@/i18n";
import { Button } from "@/ui/Button";
import { EmptyState } from "@/ui/Feedback";
import { Page } from "@/ui/Page";

export function NotFound() {
  const { t } = useI18n();
  return (
    <Page title={t.common.notFoundTitle}>
      <EmptyState
        icon="search"
        title={t.common.notFoundText}
        action={<Button label={t.common.goHome} href="/" />}
      />
    </Page>
  );
}
