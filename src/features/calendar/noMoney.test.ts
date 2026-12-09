import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";

/**
 * Money never shows on the calendar, for any role. This reads the calendar's own source
 * (queries, crew list, components, export) and the calendar page, and fails if any of them
 * mention a money table, a rate or amount column, the money formatter or the ₹ sign.
 */
const here = path.dirname(fileURLToPath(import.meta.url));
const page = path.join(here, "../../app/app/calendar");

function files(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return files(p);
    return /\.(ts|tsx)$/.test(d.name) && !/\.test\.ts$/.test(d.name) ? [p] : [];
  });
}

const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

const FORBIDDEN = [
  /event_crew_private/, /crew_role_rates/, /roleRates/, /payment_receipts/, /\bpayments\b/, /project_private/, /crew_payouts/, /\bexpenses\b/,
  /v_project_finance/, /total_amount/, /day_rate/, /full_day_rate/, /half_day_rate/, /\brate\b/, /\bamount\b/,
  /formatMoney/, /Money/, /₹/, /list_roster/, /\bphone\b/, /\bemail\b/,
];

describe("calendar never touches money", () => {
  const sources = [...files(here), ...files(page)];
  it("finds the calendar sources to scan", () => assert.ok(sources.length >= 10, `only ${sources.length} files found`));
  for (const file of sources) {
    it(path.relative(path.join(here, "../.."), file).replaceAll("\\", "/"), () => {
      const code = stripComments(fs.readFileSync(file, "utf8"));
      for (const re of FORBIDDEN) assert.doesNotMatch(code, re, `${path.basename(file)} mentions ${re}`);
    });
  }
});
