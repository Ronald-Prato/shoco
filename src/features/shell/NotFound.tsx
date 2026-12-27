import { View } from "@/ui/primitives";
import { useI18n } from "@/i18n";
import { Button } from "@/ui/Button";
import { EmptyState } from "@/ui/Feedback";
import { PageTitle } from "@/ui/Page";

export function NotFound() {
  const { t } = useI18n();
  return (
    <View role="main" style={{ flex: 1, justifyContent: "center" }}>
      <PageTitle>{t.common.notFoundTitle}</PageTitle>
      <EmptyState
        icon="search"
        title={t.common.notFoundTitle}
        text={t.common.notFoundText}
        action={<Button label={t.common.goHome} href="/" />}
      />
    </View>
  );
}
