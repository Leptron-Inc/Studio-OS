/**
 * A small RFC 4180 CSV reader. No imports, so `node --test` runs this file as it is.
 * Handles a UTF-8 BOM, CRLF / LF / CR line ends, quoted cells with "" escapes and embedded commas
 * and newlines, and comma / semicolon / tab separated files (Excel in some regions writes semicolons).
 * Blank lines are skipped. Caps are checked while reading, so an oversized file stops early.
 */
export type CsvResult =
  | { ok: true; delimiter: Delimiter; headers: string[]; rows: string[][] }
  | { ok: false; error: string };
export type Delimiter = "," | ";" | "\t";

export type CsvLimits = { maxRows: number; maxColumns: number };

/** Count each candidate outside quotes on the first line; the most frequent wins (comma on a tie). */
export function detectDelimiter(text: string): Delimiter {
  const counts: Record<Delimiter, number> = { ",": 0, ";": 0, "\t": 0 };
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (c === '"') quoted = !quoted;
    else if (!quoted && (c === "\n" || c === "\r")) break;
    else if (!quoted && c in counts) counts[c as Delimiter]++;
  }
  return counts[";"] > counts[","] && counts[";"] >= counts["\t"] ? ";" : counts["\t"] > counts[","] ? "\t" : ",";
}

export function parseCsv(input: string, limits: CsvLimits): CsvResult {
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  if (text.trim() === "") return { ok: false, error: "The file is empty." };
  const delimiter = detectDelimiter(text);

  const records: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let cellStarted = false; // a quote or any char was seen in this cell (so "" is a real empty cell)

  const endCell = () => {
    row.push(cell);
    cell = "";
    cellStarted = false;
  };
  const endRow = (): string | null => {
    endCell();
    if (!(row.length === 1 && row[0] === "")) {
      records.push(row);
      if (records.length > limits.maxRows + 1) return `Too many rows: the limit is ${limits.maxRows.toLocaleString("en-IN")}.`;
      if (row.length > limits.maxColumns && records.length === 1) return `Too many columns: the limit is ${limits.maxColumns}.`;
    }
    row = [];
    return null;
  };

  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += c;
      continue;
    }
    if (c === '"' && !cellStarted) {
      quoted = true;
      cellStarted = true;
    } else if (c === delimiter) {
      endCell();
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      const err = endRow();
      if (err) return { ok: false, error: err };
    } else {
      cell += c;
      cellStarted = true;
    }
  }
  if (quoted) return { ok: false, error: "A quoted cell is never closed. Check for a stray quote mark." };
  if (cell !== "" || cellStarted || row.length > 0) {
    const err = endRow();
    if (err) return { ok: false, error: err };
  }

  const [headerRow, ...rows] = records;
  if (!headerRow) return { ok: false, error: "The file is empty." };
  if (headerRow.length > limits.maxColumns) return { ok: false, error: `Too many columns: the limit is ${limits.maxColumns}.` };
  if (rows.length === 0) return { ok: false, error: "The file has a header row but no data rows." };
  if (rows.length > limits.maxRows) return { ok: false, error: `Too many rows: the limit is ${limits.maxRows.toLocaleString("en-IN")}.` };
  return { ok: true, delimiter, headers: headerRow.map((h) => h.trim()), rows };
}
