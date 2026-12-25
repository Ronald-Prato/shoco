import { useAuthActions } from "@convex-dev/auth/react";
import { forgetUnsent } from "@/features/editor/unsent";
import { useI18n } from "@/i18n";
import { useTask } from "@/lib/hooks";
import { Button } from "@/ui/Button";

/** The routes notice the missing session and go back to the landing page. */
export function SignOutButton({ stretch = false }: { stretch?: boolean }) {
  const { t } = useI18n();
  const { signOut } = useAuthActions();
  const [run, busy] = useTask(async () => {
    await signOut();
    forgetUnsent();
  });
  return (
    <Button
      small
      kind="ghost"
      icon="log-out"
      label={t.common.signOut}
      onPress={run}
      loading={busy}
      stretch={stretch}
    />
  );
}
