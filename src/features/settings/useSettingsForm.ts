import { useState } from "react";
import { useI18n } from "@/i18n";
import { useTask } from "@/lib/hooks";
import { useToast } from "@/ui/Toast";

export type SettingsForm<Value extends object> = ReturnType<typeof useSettingsForm<Value>>;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** The newest values, except where something else was typed over the ones before them. */
function follow<Value extends object>(typed: Value, before: Value, newest: Value): Value {
  const result = { ...newest };
  for (const key of Object.keys(typed) as (keyof Value)[]) {
    if (!same(typed[key], before[key])) result[key] = typed[key];
  }
  return result;
}

/**
 * A form over saved settings: knows whether it changed and confirms when it is
 * saved. What another window saves appears here too, field by field, so saving
 * this form never brings back an old value of a field that nobody touched here.
 */
export function useSettingsForm<Value extends object>(
  saved: Value,
  save: (value: Value) => Promise<unknown>,
) {
  const { t } = useI18n();
  const { notify } = useToast();
  const [value, setValue] = useState(saved);
  const [baseline, setBaseline] = useState(saved);
  const [submit, saving] = useTask(async () => {
    await save(value);
    // The backend may have cleaned it: the saved value replaces whatever is still this.
    setBaseline(value);
    notify(t.common.saved);
  });
  if (!saving && !same(saved, baseline)) {
    setBaseline(saved);
    setValue(follow(value, baseline, saved));
  }
  const set = <Key extends keyof Value>(key: Key) => {
    return (next: Value[Key]) => setValue((before) => ({ ...before, [key]: next }));
  };
  const changed = !same(value, baseline);
  return { value, setValue, set, submit, saving, changed, discard: () => setValue(baseline) };
}
