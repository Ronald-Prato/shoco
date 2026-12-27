import { createContext, type ReactNode, use, useLayoutEffect, useState } from "react";

type Place = (content: ReactNode) => void;
const Dock = createContext<Place>(() => {});
export const DockProvider = Dock;

/** The place of a page for what stays below its content. */
export function useDock() {
  const [content, setContent] = useState<ReactNode>(null);
  return { place: setContent as Place, docked: content !== null, slot: content };
}

/** Its children appear there. */
export function Docked({ children }: { children: ReactNode }) {
  const show = use(Dock);
  useLayoutEffect(() => show(children), [show, children]);
  useLayoutEffect(() => () => show(null), [show]);
  return null;
}
