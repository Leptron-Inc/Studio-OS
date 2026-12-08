import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { detectDelimiter, parseCsv } from "./csv.ts";

const L = { maxRows: 1000, maxColumns: 25 };
const ok = (text: string, limits = L) => {
  const r = parseCsv(text, limits);
  if (!r.ok) throw new Error(r.error);
  return r;
};

describe("parseCsv", () => {
  it("reads a plain file", () => {
    const r = ok("name,phone\nAsha,98200\nRavi,98201\n");
    assert.deepEqual(r.headers, ["name", "phone"]);
    assert.deepEqual(r.rows, [["Asha", "98200"], ["Ravi", "98201"]]);
  });
  it("strips a UTF-8 BOM and handles CRLF, CR and no final newline", () => {
    assert.deepEqual(ok("\uFEFFname,city\r\nAsha,Jaipur\r\nRavi,Pune").rows, [["Asha", "Jaipur"], ["Ravi", "Pune"]]);
    assert.deepEqual(ok("name,city\rAsha,Jaipur").rows, [["Asha", "Jaipur"]]);
  });
  it("handles quotes, escaped quotes, commas and newlines inside cells", () => {
    const r = ok('name,notes\n"Asha, Verma","She said ""call me""\nafter 5"\n');
    assert.deepEqual(r.rows, [["Asha, Verma", 'She said "call me"\nafter 5']]);
  });
  it("keeps empty cells, quoted empty cells and ragged rows as they are", () => {
    const r = ok('a,b,c\n1,,3\n"",x\n1,2,3,4\n');
    assert.deepEqual(r.rows, [["1", "", "3"], ["", "x"], ["1", "2", "3", "4"]]);
  });
  it("skips blank lines", () => assert.deepEqual(ok("a,b\n\n1,2\n\n\n3,4\n").rows, [["1", "2"], ["3", "4"]]));
  it("trims header names but not cells", () => {
    const r = ok(" name , phone \n Asha ,1\n");
    assert.deepEqual(r.headers, ["name", "phone"]);
    assert.deepEqual(r.rows, [[" Asha ", "1"]]);
  });
  it("leaves formula-looking text untouched (it is only data)", () => assert.deepEqual(ok("a\n=1+1\n+91\n@x\n-5\n").rows, [["=1+1"], ["+91"], ["@x"], ["-5"]]));
  it("reads semicolon and tab files", () => {
    assert.deepEqual(ok("name;city\nAsha;Jaipur\n").rows, [["Asha", "Jaipur"]]);
    assert.deepEqual(ok("name\tcity\nAsha\tJaipur\n").rows, [["Asha", "Jaipur"]]);
  });
  it("a delimiter inside quotes does not count when detecting", () => assert.equal(detectDelimiter('"a;b;c",d\n1,2'), ","));
  it("refuses an empty file, a header with no rows, and an unclosed quote", () => {
    for (const bad of ["", "  \n ", "name,phone\n", 'a,b\n"open,1\n']) assert.equal(parseCsv(bad, L).ok, false, JSON.stringify(bad));
  });
  it("enforces the row and column caps", () => {
    const rows = Array.from({ length: 6 }, (_, i) => `r${i}`).join("\n");
    assert.equal(parseCsv(`n\n${rows}`, { maxRows: 5, maxColumns: 25 }).ok, false);
    assert.equal(parseCsv(`n\n${rows.split("\n").slice(0, 5).join("\n")}`, { maxRows: 5, maxColumns: 25 }).ok, true);
    assert.equal(parseCsv("a,b,c\n1,2,3", { maxRows: 5, maxColumns: 2 }).ok, false);
  });
});
