import { useEffect, useState } from "react";
import { useWindowDimensions } from "@/ui/primitives";
import { todayInAruba } from "@shared/dates";
import { useToast } from "@/ui/Toast";
import { WIDE } from "@/ui/theme";

export function useWide(): boolean {
  return useWindowDimensions().width >= WIDE;
}

/** Today's date in Aruba, whatever the time zone of the device. */
export function useToday(): string {
  const [today, setToday] = useState(() => todayInAruba(Date.now()));
  useEffect(() => {
    const timer = setInterval(() => setToday(todayInAruba(Date.now())), 60_000);
    return () => clearInterval(timer);
  }, []);
  return today;
}

/** The value once it has stopped changing for a moment. */
export function useDebounced<Value>(value: Value, delay = 250): Value {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

/** Runs a task once at a time and shows its error, if any. */
export function useTask<Args extends unknown[]>(
  task: (...args: Args) => Promise<void>,
): [run: (...args: Args) => void, busy: boolean] {
  const { reportError } = useToast();
  const [busy, setBusy] = useState(false);
  const run = (...args: Args) => {
    if (busy) return;
    setBusy(true);
    task(...args)
      .catch(reportError)
      .finally(() => setBusy(false));
  };
  return [run, busy];
}
