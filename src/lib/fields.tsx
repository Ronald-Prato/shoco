/** Moves the focus to a control. A browser finds it by its id. */
export function focusField(id: string): void {
  const control = document.getElementById(id);
  control?.focus();
  control?.scrollIntoView({ block: "center" });
}

/**
 * Goes to the first field with an error, which may be out of sight, once it is on the
 * page. With a dialog open, only the fields in it count.
 */
export function focusFirstError(): void {
  setTimeout(() => {
    const dialog = [...document.querySelectorAll('[aria-modal="true"]')].at(-1);
    const field = (dialog ?? document).querySelector<HTMLElement>('[aria-invalid="true"]');
    field?.focus();
    field?.scrollIntoView({ block: "center" });
  });
}

/** The page got shorter: what is being edited may be out of sight now. */
export function keepFocusInSight(): void {
  document.activeElement?.scrollIntoView({ block: "nearest" });
}
