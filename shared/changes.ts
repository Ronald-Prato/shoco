/**
 * Forms send what they started from and what they became, never just the result. A
 * save that arrives late then changes the fields that were edited and no others.
 */
export type Change<Value extends object> = { before: Value; after: Value };

/** An absent value and an empty text are the same in a form. */
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? "") === JSON.stringify(b ?? "");

export function applyChange<Value extends object>(
  current: Value,
  { before, after }: Change<Value>,
): {
  value: Value;
  /** Fields that also changed in `current` meanwhile, to something else. */
  conflicts: (keyof Value)[];
} {
  const value = { ...current };
  const conflicts: (keyof Value)[] = [];
  for (const key of Object.keys({ ...before, ...after }) as (keyof Value)[]) {
    if (same(before[key], after[key])) continue;
    if (!same(current[key], before[key]) && !same(current[key], after[key])) conflicts.push(key);
    value[key] = after[key];
  }
  return { value, conflicts };
}
