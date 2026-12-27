/**
 * The inputs on the screen, for moving the focus to one of them: a phone has no document to
 * look for them in. Android scrolls to what gets the focus by itself.
 */
import { createContext, type ReactNode, type RefObject, use, useEffect } from "react";
import type { TextInputInstance } from "react-native";

type Field = {
  input: RefObject<TextInputInstance | null>;
  id: string | undefined;
  invalid: boolean;
  /** How many dialogs it is in. */
  layer: number;
};

const fields = new Set<Field>();
const Layer = createContext(0);

/** Around the content of a dialog. */
export function FieldLayer({ children }: { children: ReactNode }) {
  return <Layer value={use(Layer) + 1}>{children}</Layer>;
}

export function useField(
  input: RefObject<TextInputInstance | null>,
  id: string | undefined,
  invalid: boolean,
): void {
  const layer = use(Layer);
  useEffect(() => {
    const field = { input, id, invalid, layer };
    fields.add(field);
    return () => void fields.delete(field);
  }, [input, id, invalid, layer]);
}

export function focusField(id: string): void {
  [...fields].find((field) => field.id === id)?.input.current?.focus();
}

const topOf = ({ input }: Field) => input.current?.getBoundingClientRect().top ?? 0;

/** Goes to the first field with an error. With a dialog open, only the fields in it count. */
export function focusFirstError(): void {
  setTimeout(() => {
    const front = Math.max(...[...fields].map(({ layer }) => layer));
    const wrong = [...fields].filter(({ invalid, layer }) => invalid && layer === front);
    wrong.sort((one, other) => topOf(one) - topOf(other))[0]?.input.current?.focus();
  }, 50);
}

export function keepFocusInSight(): void {}
