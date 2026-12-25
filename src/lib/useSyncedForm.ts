import { useState } from "react";
import { applyChange } from "@shared/changes";

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * A form over something saved. What another window saves appears here too, field by
 * field, except where something was typed. Saving sends both `baseline` and `value`,
 * so the backend knows which fields were edited.
 */
export function useSyncedForm<Value extends object>(saved: Value) {
  const [value, setValue] = useState(saved);
  const [baseline, setBaseline] = useState(saved);
  if (!same(saved, baseline)) {
    setBaseline(saved);
    setValue(applyChange(saved, { before: baseline, after: value }).value);
  }
  const set = <Key extends keyof Value>(key: Key) => {
    return (next: Value[Key]) => setValue((before) => ({ ...before, [key]: next }));
  };
  return { value, setValue, set, baseline, setBaseline, changed: !same(value, baseline) };
}
