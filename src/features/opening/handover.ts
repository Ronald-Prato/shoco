/**
 * Between the opening and the page under it. A page that starts with the last frame of the
 * opening says that it is ready, and then the opening leaves at once, where it would fade.
 */
import { useEffect, useSyncExternalStore } from "react";

let over = false;
let ready = false;
const listeners = new Set<() => void>();

export const isAwaited = () => ready;

export function openingIsOver() {
  if (over) return;
  over = true;
  for (const listener of listeners) listener();
}

/** Whether the opening is over. `ready` when the page can take its place. */
export function useOpeningOver(isReady: boolean): boolean {
  useEffect(() => {
    ready = isReady;
    return () => {
      ready = false;
    };
  }, [isReady]);
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => over,
    () => over,
  );
}
