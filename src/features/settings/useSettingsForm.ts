import { useState } from "react";
import { useI18n } from "@/i18n";
import { useTask } from "@/lib/hooks";
import { useToast } from "@/ui/Toast";

/** A form over saved settings: knows whether it changed and confirms when it is saved. */
export function useSettingsForm<Value>(saved: Value, save: (value: Value) => Promise<unknown>) {
  const { t } = useI18n();
  const { notify } = useToast();
  const [value, setValue] = useState(saved);
  const [baseline, setBaseline] = useState(saved);
  const [submit, saving] = useTask(async () => {
    await save(value);
    setBaseline(value);
    notify(t.common.saved);
  });
  const set = <Key extends keyof Value>(key: Key) => {
    return (next: Value[Key]) => setValue((before) => ({ ...before, [key]: next }));
  };
  const changed = JSON.stringify(value) !== JSON.stringify(baseline);
  return { value, setValue, set, submit, saving, changed };
}
