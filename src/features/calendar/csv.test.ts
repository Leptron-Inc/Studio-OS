import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { csvCell, toCsv } from "./csv.ts";

describe("csvCell", () => {
  it("leaves plain text alone", () => assert.equal(csvCell("Sangeet"), "Sangeet"));
  it("quotes commas, quotes and newlines", () => {
    assert.equal(csvCell("Taj, Udaipur"), '"Taj, Udaipur"');
    assert.equal(csvCell('The "big" day'), '"The ""big"" day"');
    assert.equal(csvCell("line1\nline2"), '"line1\nline2"');
  });
  it("neutralises formula starters", () => {
    for (const bad of ["=SUM(A1)", "+91 98200", "-1+1", "@cmd", "=HYPERLINK(\"http://x\")"]) {
      assert.ok(csvCell(bad).replace(/^"/, "").startsWith("'"), bad);
    }
  });
  it("neutralises a leading tab or carriage return", () => {
    assert.equal(csvCell("\t=1+1"), "'\t=1+1");
    assert.equal(csvCell("\r=1+1"), `"'\r=1+1"`); // also quoted because of the CR
    assert.equal(csvCell("\tplain"), "'\tplain");
  });
  it("neutralises a formula hidden behind spaces", () => assert.equal(csvCell("  =1+1"), "'  =1+1"));
  it("does not touch a dash or plus in the middle", () => {
    assert.equal(csvCell("Pre-wedding"), "Pre-wedding");
    assert.equal(csvCell("a=b"), "a=b");
  });
  it("handles null, undefined and numbers", () => {
    assert.equal(csvCell(null), "");
    assert.equal(csvCell(undefined), "");
    assert.equal(csvCell(3), "3");
  });
});

describe("toCsv", () => {
  it("writes a BOM, CRLF rows and guards every cell", () => {
    const out = toCsv([["Date", "Event"], ["2027-03-01", "=EVIL()"], ["2027-03-02", "A, B"]]);
    assert.equal(out, "\uFEFFDate,Event\r\n2027-03-01,'=EVIL()\r\n2027-03-02,\"A, B\"\r\n");
  });
});
