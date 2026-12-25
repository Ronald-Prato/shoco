import { ConvexError } from "convex/values";
import { useState } from "react";
import { applyChange, type Change } from "@shared/changes";

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * A form over something saved. What another window saves appears here too, field by
 * field, except where something was typed: those fields are in `conflicts` until the
 * person chooses. Saving sends both `baseline` and `value`, so the backend knows which
 * fields were edited.
 */
export function useSyncedForm<Value extends object>(saved: Value) {
  const [value, setValue] = useState(saved);
  const [baseline, setBaseline] = useState(saved);
  const [contested, setContested] = useState<readonly (keyof Value)[]>([]);
  const [sending, setSending] = useState(false);
  // What arrives while it is being saved is probably the save itself.
  if (!sending && !same(saved, baseline)) {
    const synced = applyChange(saved, { before: baseline, after: value });
    setBaseline(saved);
    setValue(synced.value);
    setContested([...new Set([...contested, ...synced.conflicts])]);
  }
  const conflicts = contested.filter((key) => !same(value[key], baseline[key]));
  const set = <Key extends keyof Value>(key: Key) => {
    return (next: Value[Key]) => setValue((before) => ({ ...before, [key]: next }));
  };
  const send = async (save: (change: Change<Value>) => Promise<unknown>) => {
    // Here and not only in the button, because Enter saves too.
    if (conflicts.length > 0) throw new ConvexError({ code: "changedElsewhere" });
    setSending(true);
    try {
      await save({ before: baseline, after: value });
      // The backend may have cleaned it: the saved value replaces whatever is still this.
      setBaseline(value);
    } finally {
      setSending(false);
    }
  };
  return {
    value,
    setValue,
    set,
    baseline,
    changed: !same(value, baseline),
    send,
    discard: () => setValue(baseline),
    /** Fields that another window saved after they were edited here, with another value. */
    conflicts,
    keepMine: () => setContested([]),
    takeSaved: () => {
      setContested([]);
      setValue((before) => {
        const theirs = conflicts.map((key) => [key, baseline[key]] as const);
        return { ...before, ...Object.fromEntries(theirs) };
      });
    },
  };
}

export type SyncedForm<Value extends object> = ReturnType<typeof useSyncedForm<Value>>;
