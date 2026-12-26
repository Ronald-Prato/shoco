import { useI18n } from "@/i18n";
import type { LeaveGuard } from "@/lib/leaveGuard";
import { ConfirmDialog } from "./Dialog";
import { Text } from "./Text";

/** The question of `useLeaveGuard`. */
export function LeaveDialog({
  guard,
  sending = false,
}: {
  guard: LeaveGuard;
  /** It is being saved right now, so leaving does not undo it. */
  sending?: boolean;
}) {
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
      <Text>{sending ? t.common.late : t.leave.text}</Text>
    </ConfirmDialog>
  );
}
