import type { Change } from "@shared/changes";
import { useI18n } from "@/i18n";
import { useTask } from "@/lib/hooks";
import { useSyncedForm } from "@/lib/useSyncedForm";
import { useToast } from "@/ui/Toast";

export type SettingsForm<Value extends object> = ReturnType<typeof useSettingsForm<Value>>;

/** A form over saved settings: knows whether it changed and confirms when it is saved. */
export function useSettingsForm<Value extends object>(
  saved: Value,
  save: (change: Change<Value>) => Promise<unknown>,
) {
  const { t } = useI18n();
  const { notify } = useToast();
  const { baseline, setBaseline, ...form } = useSyncedForm(saved);
  const [submit, saving] = useTask(async () => {
    await save({ before: baseline, after: form.value });
    // The backend may have cleaned it: the saved value replaces whatever is still this.
    setBaseline(form.value);
    notify(t.common.saved);
  });
  return { ...form, submit, saving, discard: () => form.setValue(baseline) };
}
