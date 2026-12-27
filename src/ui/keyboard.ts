import type { ViewProps } from "./primitives";

const STEPS: Partial<Record<string, number>> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

function handleKey(event: KeyboardEvent & { currentTarget: HTMLElement }) {
  const focused = event.target as HTMLElement;
  const role = focused.getAttribute("role");
  if (event.key === " " && (role === "checkbox" || role === "radio")) {
    event.preventDefault();
    focused.click();
    return;
  }
  const step = STEPS[event.key];
  if (!step || role !== "radio") return;
  event.preventDefault();
  const radios = [...event.currentTarget.querySelectorAll<HTMLElement>("[role=radio]")];
  const next = radios[(radios.indexOf(focused) + step + radios.length) % radios.length];
  next?.focus();
  next?.click();
}

/**
 * What browsers do on their own for native checkboxes and radio buttons: Space
 * chooses, and the arrows move through a group. For the View around them.
 */
export const choiceKeys = { onKeyDown: handleKey } as unknown as ViewProps;
