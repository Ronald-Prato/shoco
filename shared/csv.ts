export type CsvRow = readonly (string | number)[];

/** Spreadsheets run cells that start like a formula, so those are turned into plain text. */
function cell(value: string | number): string {
  if (typeof value === "number") return String(value);
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** Rows to add to a file that has already been started. */
export function csvLines(rows: readonly CsvRow[]): string {
  return rows.map((row) => `${row.map(cell).join(",")}\r\n`).join("");
}

/** A whole file. The byte order mark makes Excel read accents correctly. */
export function toCsv(rows: readonly CsvRow[]): string {
  return `\uFEFF${csvLines(rows)}`;
}
