import assert from "node:assert/strict";
import test from "node:test";
import { assertLocalSupabase, isLocalSupabaseUrl, NotLocalError, parseEnv, validateLocalEnv } from "./localGuard.ts";

test("accepts the local stack", () => {
  for (const u of ["http://127.0.0.1:54321", "http://localhost:54321", "http://localhost", "https://127.0.0.1:54321/rest/v1"]) {
    assert.equal(isLocalSupabaseUrl(u), true, u);
    assert.doesNotThrow(() => assertLocalSupabase(u));
  }
});

test("refuses production and look-alike URLs", () => {
  const bad = [
    "https://abcdefgh.supabase.co",
    "https://db.example.com",
    "http://127.0.0.1.evil.com",
    "http://localhost.evil.com:54321",
    "http://evil.com/127.0.0.1",
    "http://127.0.0.1@evil.com",
    "http://localhost:x@evil.com",
    "http://0.0.0.0:54321",
    "http://192.168.1.10:54321",
    "ftp://127.0.0.1",
    "127.0.0.1:54321",
    "",
    "not a url",
  ];
  for (const u of bad) {
    assert.equal(isLocalSupabaseUrl(u), false, u);
    assert.throws(() => assertLocalSupabase(u), NotLocalError, u);
  }
});

test("refuses unset values", () => {
  assert.throws(() => assertLocalSupabase(undefined), NotLocalError);
  assert.throws(() => assertLocalSupabase(null), NotLocalError);
});

const GOOD = {
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
  SUPABASE_SERVICE_ROLE_KEY: "service",
  NEXT_PUBLIC_APP_URL: "http://localhost:3200",
  RATE_LIMIT_SECRET: "local",
};

test("validateLocalEnv: good env passes, production URL or placeholder fails", () => {
  assert.equal(validateLocalEnv(GOOD).NEXT_PUBLIC_SUPABASE_URL, "http://127.0.0.1:54321");
  assert.throws(() => validateLocalEnv({ ...GOOD, NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co" }), NotLocalError);
  assert.throws(() => validateLocalEnv({ ...GOOD, SUPABASE_SERVICE_ROLE_KEY: "<fill me>" }), /not set/);
  assert.throws(() => validateLocalEnv({ ...GOOD, RATE_LIMIT_SECRET: "" }), /not set/);
});

test("parseEnv: comments, quotes and CRLF", () => {
  const v = parseEnv('# c\r\nA=1\r\nB="two words"\r\n\r\nC = \'x\'\r\n');
  assert.deepEqual(v, { A: "1", B: "two words", C: "x" });
});

test("assertLocalCliArgs: local commands pass, anything remote or linked is refused", async () => {
  const { assertLocalCliArgs } = await import("./localGuard.ts");
  for (const ok of [["start"], ["stop"], ["db", "reset"], ["db", "query", "-f", "x.sql"], ["status", "-o", "env"]]) {
    assert.doesNotThrow(() => assertLocalCliArgs(ok), ok.join(" "));
  }
  for (const bad of [["db", "reset", "--remote"], ["db", "push", "--linked"], ["db", "query", "--remote=abc"], ["db", "reset", "--db-url", "postgres://x"], ["x", "--project-ref=abc"]]) {
    assert.throws(() => assertLocalCliArgs(bad), NotLocalError, bad.join(" "));
  }
});
