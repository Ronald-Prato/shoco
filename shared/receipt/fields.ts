/** The blanks of a receipt, by name, to say which ones a voice note is about. */
import type { NoteChanges, Sale } from "./note";

export type LineField = "description" | "quantity" | "price";
/** Of the line with this id, or of one that is not on the paper yet. */
export type ReceiptField = "customer" | "currency" | "method" | `${string}.${LineField}`;
/** Instead of an id, for what the note adds. */
export const NEW_LINE = "new";
export const LINE_FIELDS: readonly LineField[] = ["description", "quantity", "price"];

export const lineField = (id: string, field: LineField): ReceiptField => `${id}.${field}`;

/** What the note is about to write over. What it repeats without changing is left out. */
export function changedFields(sale: Sale, changes: NoteChanges): Set<ReceiptField> {
  const fields = new Set<ReceiptField>();
  for (const name of ["customer", "currency", "method"] as const) {
    if (changes[name] !== undefined && changes[name] !== sale[name]) fields.add(name);
  }
  for (const { id, ...said } of changes.set) {
    const line = sale.lines.find((candidate) => candidate.id === id);
    const differs = (before: unknown, after: unknown) => after !== undefined && after !== before;
    if (differs(line?.description, said.description)) fields.add(lineField(id, "description"));
    if (differs(line?.quantityMilli, said.quantityMilli)) fields.add(lineField(id, "quantity"));
    if (differs(line?.unitPriceCents, said.unitPriceCents)) fields.add(lineField(id, "price"));
  }
  for (const id of changes.remove) {
    for (const field of LINE_FIELDS) fields.add(lineField(id, field));
  }
  for (const line of changes.add) {
    fields.add(lineField(NEW_LINE, "description"));
    if (line.quantityMilli !== undefined) fields.add(lineField(NEW_LINE, "quantity"));
    if (line.unitPriceCents !== undefined) fields.add(lineField(NEW_LINE, "price"));
  }
  return fields;
}
