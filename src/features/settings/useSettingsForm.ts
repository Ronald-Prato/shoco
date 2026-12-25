import type { Change } from "@shared/changes";
import { useI18n } from "@/i18n";
import { useTask } from "@/lib/hooks";
import { useSyncedForm } from "@/lib/useSyncedForm";
import { useToast } from "@/ui/Toast";

export type SettingsForm<Value extends object> = ReturnType<typeof useSettingsForm<Value>>;

/** A form over saved settings that confirms when it is saved. */
export function useSettingsForm<Value extends object>(
  saved: Value,
  save: (change: Change<Value>) => Promise<unknown>,
) {
  const { t } = useI18n();
  const { notify } = useToast();
  const form = useSyncedForm(saved);
  const [submit, saving] = useTask(async () => {
    await form.send(save);
    notify(t.common.saved);
  });
  return { ...form, submit, saving };
}
