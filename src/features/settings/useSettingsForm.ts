import { useState } from "react";
import { useI18n } from "@/i18n";
import { useTask } from "@/lib/hooks";
import { useToast } from "@/ui/Toast";

export type SettingsForm<Value> = ReturnType<typeof useSettingsForm<Value>>;

/**
 * A form over saved settings: knows whether it changed and confirms when it is
 * saved. `save` may return the value as it was stored, when it is not the same.
 */
export function useSettingsForm<Value>(
  saved: Value,
  save: (value: Value) => Promise<Value | null | void>,
) {
  const { t } = useI18n();
  const { notify } = useToast();
  const [value, setValue] = useState(saved);
  const [baseline, setBaseline] = useState(saved);
  const [submit, saving] = useTask(async () => {
    const stored = (await save(value)) ?? value;
    setBaseline(stored);
    // Keeps what was typed while it was being saved.
    setValue((now) => (now === value ? stored : now));
    notify(t.common.saved);
  });
  const set = <Key extends keyof Value>(key: Key) => {
    return (next: Value[Key]) => setValue((before) => ({ ...before, [key]: next }));
  };
  const changed = JSON.stringify(value) !== JSON.stringify(baseline);
  // Saved in another window. It is shown here too, unless that would undo typing.
  const [seen, setSeen] = useState(saved);
  if (!saving && JSON.stringify(saved) !== JSON.stringify(seen)) {
    setSeen(saved);
    if (!changed) {
      setValue(saved);
      setBaseline(saved);
    }
  }
  return { value, setValue, set, submit, saving, changed, discard: () => setValue(baseline) };
}
