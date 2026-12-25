import { useI18n } from "@/i18n";
import type { LeaveGuard } from "@/lib/leaveGuard";
import { ConfirmDialog } from "./Dialog";
import { Text } from "./Text";

/** The question of `useLeaveGuard`. */
export function LeaveDialog({ guard }: { guard: LeaveGuard }) {
  const { t } = useI18n();
  return (
    <ConfirmDialog
      visible={guard.asking}
      title={t.leave.title}
      confirmLabel={t.leave.confirm}
      danger
      onClose={guard.stay}
      onConfirm={guard.leave}
    >
      <Text>{t.leave.text}</Text>
    </ConfirmDialog>
  );
}
