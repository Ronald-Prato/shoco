import { type RefObject, useEffect } from "react";
import type { ViewProps } from "./primitives";

type Place = RefObject<unknown>;

/** While `busy`, nothing in there can be used, and afterwards the focus is where it was. */
export function useInert(place: Place, busy: boolean): void {
  useEffect(() => {
    if (busy && place.current) return freeze(place.current as HTMLElement);
  }, [place, busy]);
}

/** Returns how to undo it. */
function freeze(element: HTMLElement): () => void {
  const focused = document.activeElement;
  element.inert = true;
  return () => {
    element.inert = false;
    if (focused instanceof HTMLElement && element.contains(focused)) focused.focus();
  };
}

const STEPS: Record<string, (index: number, count: number) => number> = {
  ArrowDown: (index, count) => (index + 1) % count,
  ArrowUp: (index, count) => (index - 1 + count) % count,
  Home: () => 0,
  End: (_, count) => count - 1,
};

/** A menu takes the focus when it opens, and the arrows move it. */
export function useMenuKeys(place: Place): ViewProps {
  useEffect(() => {
    // A frame later, once the modal has noted where to return the focus when it closes.
    const frame = requestAnimationFrame(() => itemsIn(place)[0]?.focus());
    return () => cancelAnimationFrame(frame);
  }, [place]);
  const onKeyDown = (event: KeyboardEvent) => {
    const step = STEPS[event.key];
    if (!step) return;
    event.preventDefault();
    const all = itemsIn(place);
    all[step(all.indexOf(document.activeElement as HTMLElement), all.length)]?.focus();
  };
  return { onKeyDown } as object;
}

function itemsIn(place: Place): HTMLElement[] {
  const element = place.current as HTMLElement | null;
  return [...(element?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])];
}

/** So that it is read, and the page scrolls to it. */
export function focusOn(place: Place): void {
  (place.current as HTMLElement | null)?.focus();
}
