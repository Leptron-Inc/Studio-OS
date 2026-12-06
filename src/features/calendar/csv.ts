/**
 * CSV for the calendar export. Cells that a spreadsheet could run as a formula (they start with
 * = + - @, a tab or a carriage return, with or without leading spaces) get a leading apostrophe,
 * then standard quoting. No imports.
 */
const FORMULA = /^[\t\r]|^\s*[=+\-@]/;

export function csvCell(value: string | number | null | undefined): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (FORMULA.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CRLF line endings and a BOM so Excel opens ₹/Indian names as UTF-8. */
export function toCsv(rows: readonly (readonly (string | number | null | undefined)[])[]): string {
  return "\uFEFF" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
