import { createContext, type ReactNode, use, useLayoutEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";

type Place = { element: Element | null; setDocked: (docked: boolean) => void };
const Dock = createContext<Place>({ element: null, setDocked: () => {} });
export const DockProvider = Dock;

/** The place of a page for what stays below its content. */
export function useDock() {
  const [element, setElement] = useState<Element | null>(null);
  const [docked, setDocked] = useState(false);
  const place = useMemo(() => ({ element, setDocked }), [element]);
  return { place, docked, slot: <div ref={setElement} /> };
}

/** Its children appear there. */
export function Docked({ children }: { children: ReactNode }) {
  const { element, setDocked } = use(Dock);
  useLayoutEffect(() => {
    setDocked(true);
    return () => setDocked(false);
  }, [setDocked]);
  return element && createPortal(children, element);
}
